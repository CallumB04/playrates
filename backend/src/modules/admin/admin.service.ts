import {
  ACTIVITY_KINDS,
  ACTIVITY_PERIODS,
  patchNoteAnnouncement,
  wrappedSeasonAt,
  wrappedYearAt,
  type RichTextDoc,
} from "@playrates/shared";
import type {
  ActivityPeriod,
  AdminActivityCounts,
  AdminActivityQuery,
  AdminActivityRun,
  AdminActivityRunQuery,
  AdminActivityRunsQuery,
  AdminActivityScope,
  AdminAttention,
  AdminGameEventsQuery,
  AdminGlance,
  AdminDatabaseTable,
  AdminHealth,
  AdminImportResult,
  AdminJobFailure,
  AdminMetric,
  AdminPullInput,
  AdminRange,
  AdminUsersQuery,
  AdminEmailMessagesQuery,
  AnnouncementInput,
  EmailAudience,
  PatchNote,
  SendAnnouncementInput,
} from "@playrates/shared";
import { errorText } from "../../lib/errorText.js";
import { AppError } from "../../lib/AppError.js";
import { wrappedPublishedKey } from "../wrapped/wrapped.ready.js";
import { paginate, toRange } from "../../lib/pagination.js";
import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { GamesService } from "../games/games.service.js";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import type { WrappedRepository } from "../wrapped/wrapped.repository.js";
import type { AdminRepository } from "./admin.repository.js";
import { JOB_NAMES, type JobName } from "./alerts.js";
import type { FeedbackRepository } from "../feedback/feedback.repository.js";
import type { EmailService, NewsContent } from "../email/email.service.js";
import type { Logger } from "../../lib/logger.js";
import {
  DATABASE_DAYS,
  databaseFull,
  toDatabaseSize,
} from "./databaseSize.js";
import {
  isoDay,
  IGDB_USAGE_DAYS,
  rangeWindow,
  toActivityEvent,
  toActivityRun,
  toAnnouncement,
  toCursorPage,
  toGameEvent,
  toGameSummary,
  toMetricDetail,
  toOverview,
  toIgdbUsage,
  toPatchNote,
  toServerError,
  toClientError,
  toCohorts,
  toStaying,
  addDays,
  toUserSummary,
  toEmailMessage,
  toAdminProgress,
  waitingPatchNotes,
} from "./admin.mapper.js";

/** When this instance started, for "up since" on the health view. */
const bootedAt = Date.now();

const DAY_MS = 86_400_000;

/** Twelve weeks: enough for a person's habits to show, few enough to draw. */
// Two months: long enough for the oldest to have a month-later answer.
const COHORT_WEEKS = 9;

/** How far the "still coming back" curve runs after joining. Past the
 *  period's own length, no one who joined in it has got that far. */
const CURVE_DAYS: Record<AdminRange, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "12m": 180,
};
const ACTIVE_DAYS_SHOWN = 84;

/** A thread this old has been let go; past it the list would only nag. */
const UNANSWERED_DAYS = 14;
const UNANSWERED_SHOWN = 20;
/** A failed job nobody dismissed has since run many times over. */
const JOB_FAILED_DAYS = 7;

const jobsSince = (at: Date) =>
  new Date(at.getTime() - JOB_FAILED_DAYS * DAY_MS).toISOString();

const jobOfPath = (path: string): JobName | null => {
  const job = path.replace("/cron/", "");
  return Object.hasOwn(JOB_NAMES, job) ? (job as JobName) : null;
};

const dismissedKey = (job: JobName) => `dismissed:job:${job}`;

/** "The trending games job" as a line of its own: "Trending games job". */
const jobTitle = (job: JobName) => {
  const name = JOB_NAMES[job].replace(/^The /, "");
  return name.charAt(0).toUpperCase() + name.slice(1);
};
/** Past these a table is too small to matter. */
const TABLES_SHOWN = 7;

/** Everything behind /admin. requireAdmin has already run by the time any of
 *  this is reached, so nothing here checks the caller again. */
export const createAdminService = (deps: {
  repo: AdminRepository;
  games: GamesRepository;
  gamesService: GamesService;
  notifications: NotificationsRepository;
  feedback: Pick<FeedbackRepository, "unreadCount">;
  provider: GamesProvider;
  emails: Pick<
    EmailService,
    | "broadcastNews"
    | "sendNewsTest"
    | "newsRecipientCount"
    | "stats"
    | "lastDay"
    | "messages"
  >;
  wrapped: Pick<WrappedRepository, "openedOwn">;
  /** The admin's own address, for a test when the token didn't carry it. */
  emailOf: (userId: string) => Promise<string | null>;
  logger: Pick<Logger, "error">;
  now?: () => Date;
}) => {
  const { repo, games, gamesService, notifications, provider, emails } = deps;
  const now = deps.now ?? (() => new Date());
  const sinceOf = (period: ActivityPeriod | undefined) =>
    period
      ? new Date(
          now().getTime() - ACTIVITY_PERIODS[period] * DAY_MS,
        ).toISOString()
      : undefined;

  const known = (counts: Record<string, number>): AdminActivityCounts =>
    Object.fromEntries(
      ACTIVITY_KINDS.filter((k) => counts[k]).map((k) => [k, counts[k]]),
    );

  /** Each failed job once, by its newest failure, unless that one or a
   *  later one has been dismissed. */
  const undismissedJobs = async (
    failures: { id: number; path: string }[],
  ): Promise<AdminJobFailure[]> => {
    const latest = new Map<JobName, number>();
    for (const { id, path } of failures) {
      const job = jobOfPath(path);
      if (job && !latest.has(job)) latest.set(job, id);
    }
    const waiting = await Promise.all(
      [...latest].map(async ([job, id]) => {
        const dismissed = await repo.getSetting<number>(dismissedKey(job));
        return dismissed !== null && dismissed >= id
          ? []
          : [{ id, name: jobTitle(job) }];
      }),
    );
    return waiting.flat();
  };

  /** Never the reason the rest of Health, or what needs them, doesn't load. */
  const databaseSize = async (at: Date) => {
    try {
      const [bytes, days] = await Promise.all([
        repo.databaseBytes(),
        repo.databaseSizes(
          isoDay(new Date(at.getTime() - DATABASE_DAYS * DAY_MS)),
        ),
      ]);
      return toDatabaseSize(bytes, days, at);
    } catch (error) {
      deps.logger.error({ err: error }, "database size failed");
      return null;
    }
  };

  /** The news email after the in-app one has gone. A failure here leaves
   *  the announcement sent and simply not marked emailed. */
  const emailNews = async (announcementId: number, content: NewsContent) => {
    try {
      const { emailed, broadcastId } = await emails.broadcastNews(content);
      if (emailed)
        await repo.markAnnouncementEmailed(announcementId, broadcastId);
    } catch (error) {
      deps.logger.error({ err: error, announcementId }, "news email failed");
    }
  };

  /** The test's email, to the admin alone. */
  const testAddress = async (
    actorId: string,
    actorEmail: string | undefined,
  ) => {
    const to = actorEmail ?? (await deps.emailOf(actorId));
    if (!to)
      throw AppError.badRequest(
        "Your account has no email address to send a test to",
      );
    return to;
  };

  const emailTest = async (
    content: NewsContent,
    actorId: string,
    actorEmail: string | undefined,
  ) => {
    await emails.sendNewsTest(
      content,
      await testAddress(actorId, actorEmail),
      actorId,
    );
  };

  const patchNoteContent = (
    entry: { body: unknown; patch_note?: unknown },
    note: { title: string | null; link: string },
  ): NewsContent => ({
    kind: "patch_notes",
    subject: patchNoteAnnouncement(note.title, note.link).title,
    title: note.title,
    doc: entry.body as RichTextDoc,
    note: (entry.patch_note as PatchNote | null | undefined) ?? null,
    link: note.link,
  });

  const findGame = async (id: number) => {
    const row = await games.findById(id);
    if (!row) throw AppError.notFound("Game");
    return toGameSummary(row);
  };

  const igdbUsage = async () => {
    const today = now();
    const from = isoDay(
      new Date(today.getTime() - (IGDB_USAGE_DAYS - 1) * DAY_MS),
    );
    return toIgdbUsage(await repo.igdbUsage(from), today);
  };

  /** Only to the admin, and kept out of the history: it is a proof. */
  const sendTestAnnouncement = async (
    input: AnnouncementInput,
    actorId: string,
  ) => {
    await notifications.raise({
      userId: actorId,
      kind: "announcement",
      data: {
        tone: input.tone,
        title: input.title,
        body: input.body,
        link: input.link,
        test: true,
      },
      dedupeKey: `announcement_test:${now().getTime()}`,
    });
  };

  return {
    async progress() {
      return toAdminProgress(await repo.progress());
    },

    /** How the people who joined in a period got on, beside those who
     *  joined in the period before, and the curve of who kept coming. */
    async staying(range: AdminRange) {
      const window = rangeWindow(range, now());
      const [current, previous, curve] = await Promise.all([
        repo.staying(window.from, window.to),
        repo.staying(window.previousFrom, addDays(window.from, -1)),
        repo.returnCurve(window.from, window.to, CURVE_DAYS[range]),
      ]);
      return toStaying(range, current, previous, curve);
    },

    async cohorts() {
      return toCohorts(await repo.cohorts(COHORT_WEEKS));
    },

    async overview(range: AdminRange) {
      const window = rangeWindow(range, now());
      const [totals, rows] = await Promise.all([
        repo.totals(),
        repo.series(window.previousFrom, window.to, window.bucket),
      ]);
      return toOverview(window, totals, rows);
    },

    async metricDetail(metric: AdminMetric, range: AdminRange) {
      const window = rangeWindow(range, now());
      const to = new Date(Date.parse(`${window.to}T00:00:00Z`) + DAY_MS);
      const raw = await repo.metricDetail(
        metric,
        `${window.from}T00:00:00Z`,
        to.toISOString(),
      );
      return toMetricDetail(metric, raw);
    },

    async activity({ period, ...query }: AdminActivityQuery) {
      const rows = await repo.activity({ ...query, since: sinceOf(period) });
      return toCursorPage(rows, query.limit, toActivityEvent);
    },

    /** The activity with each person's day of one kind of thing as one. */
    async activityRuns({ period, ...query }: AdminActivityRunsQuery): Promise<{
      data: AdminActivityRun[];
      nextBefore: number | null;
    }> {
      const rows = await repo.activityRuns({
        ...query,
        since: sinceOf(period),
      });
      const page = rows.slice(0, query.limit);
      return {
        data: page.flatMap(toActivityRun),
        nextBefore:
          rows.length > query.limit ? (page.at(-1)?.latest_id ?? null) : null,
      };
    },

    async activityRun(
      latestId: number,
      { period, ...query }: AdminActivityRunQuery,
    ) {
      const rows = await repo.activityRun(latestId, {
        ...query,
        since: sinceOf(period),
      });
      return toCursorPage(rows, query.limit, toActivityEvent);
    },


    /** Only kinds the log knows: an old one no longer listed isn't counted. */
    async activityCounts({
      period,
      ...scope
    }: AdminActivityScope): Promise<AdminActivityCounts> {
      const counts = await repo.activityCounts({
        ...scope,
        since: sinceOf(period),
      });
      return known(counts);
    },

    async users(query: AdminUsersQuery) {
      const pagination = { page: query.page, limit: query.limit };
      const { from, to } = toRange(pagination);
      const { rows, total } = await repo.users(query, from, to);
      const steps = await repo.joinSteps(rows.map((row) => row.id));
      const at = now().getTime();
      return paginate(
        rows.map((row) => ({
          ...toUserSummary(row, at),
          ...steps.get(row.id),
        })),
        pagination,
        total,
      );
    },

    async user(id: string) {
      const row = await repo.userById(id);
      if (!row) throw AppError.notFound("User");
      const from = isoDay(
        new Date(now().getTime() - (ACTIVE_DAYS_SHOWN - 1) * DAY_MS),
      );
      return {
        ...toUserSummary(row, now().getTime()),
        activeDays: await repo.userActiveDays(id, from),
      };
    },

    async gameEvents(query: AdminGameEventsQuery) {
      const rows = await repo.gameEvents(query);
      return toCursorPage(rows, query.limit, toGameEvent);
    },

    async searchGames(term: string) {
      // The admin looks after every game, including the ones filtered out
      // of everyone's listings by default.
      const { rows } = await games.searchLocal(term, 12, true);
      return rows.map(toGameSummary);
    },

    igdbUsage,

    pull(input: AdminPullInput, actorId: string) {
      return gamesService.pullByDate(input, actorId, now());
    },

    async importGame(
      igdbId: number,
      actorId: string,
    ): Promise<AdminImportResult> {
      const { game, created } = await gamesService.importByIgdbId(igdbId, {
        id: actorId,
        source: "admin",
      });
      return { game: await findGame(game.id), created };
    },

    async setTrending(id: number, isTrending: boolean, actorId: string) {
      await gamesService.setTrending(id, isTrending, actorId);
      return findGame(id);
    },

    async resync(id: number, actorId: string) {
      const ok = await gamesService.resyncDetails(id, actorId);
      if (!ok) {
        throw AppError.upstream(
          "IGDB did not return this game’s details. The game log has the reason.",
        );
      }
      return findGame(id);
    },

    async listAnnouncements() {
      return (await repo.listAnnouncements()).map(toAnnouncement);
    },

    async sendAnnouncement(input: SendAnnouncementInput, actorId: string) {
      const created = await repo.createAnnouncement(input, actorId);
      await repo.broadcastAnnouncement(created.id);
      if (input.email) {
        await emailNews(created.id, { kind: "announcement", ...input });
      }
      const card = await repo.findAnnouncement(created.id);
      if (!card) throw AppError.internal("Announcement did not persist");
      return toAnnouncement(card);
    },

    async sendTestAnnouncement(
      input: SendAnnouncementInput,
      actorId: string,
      actorEmail?: string,
    ) {
      await sendTestAnnouncement(input, actorId);
      if (input.email) {
        await emailTest(
          { kind: "announcement", ...input },
          actorId,
          actorEmail,
        );
      }
    },

    async emailAudience(): Promise<EmailAudience> {
      return { newsSubscribers: await emails.newsRecipientCount() };
    },

    emailStats: () => emails.stats(),

    async emailMessages(query: AdminEmailMessagesQuery) {
      const { rows, limit } = await emails.messages(query);
      return toCursorPage(rows, limit, toEmailMessage);
    },

    async listPatchNotes() {
      const [entries, sent] = await Promise.all([
        repo.listPatchNoteEntries(),
        repo.standingPatchNoteAnnouncements(),
      ]);
      const byEntry = new Map(sent.map((a) => [a.patch_note_message_id, a]));
      return entries.map((e) => toPatchNote(e, byEntry.get(e.id)));
    },

    async sendPatchNote(messageId: number, actorId: string, email = false) {
      const entry = await repo.findPatchNoteEntry(messageId);
      if (!entry) throw AppError.notFound("Patch notes entry");
      const standing = (await repo.standingPatchNoteAnnouncements()).some(
        (a) => a.patch_note_message_id === messageId,
      );
      const told = () =>
        AppError.conflict(
          "already_exists",
          "Everyone has already been told about this entry",
        );
      if (standing) throw told();

      const note = toPatchNote(entry, undefined);
      const created = await repo
        .createAnnouncement(
          patchNoteAnnouncement(note.title, note.link),
          actorId,
          messageId,
        )
        .catch((error: unknown) => {
          // Two sends at once: the unique index lets only one through.
          if ((error as { code?: string }).code === "23505") throw told();
          throw error;
        });
      await repo.broadcastAnnouncement(created.id);
      if (email) await emailNews(created.id, patchNoteContent(entry, note));
      const card = await repo.findAnnouncement(created.id);
      if (!card) throw AppError.internal("Announcement did not persist");
      return toPatchNote(entry, card);
    },

    async sendTestPatchNote(
      messageId: number,
      actorId: string,
      email = false,
      actorEmail?: string,
    ) {
      const entry = await repo.findPatchNoteEntry(messageId);
      if (!entry) throw AppError.notFound("Patch notes entry");
      const note = toPatchNote(entry, undefined);
      await sendTestAnnouncement(
        patchNoteAnnouncement(note.title, note.link),
        actorId,
      );
      if (email)
        await emailTest(patchNoteContent(entry, note), actorId, actorEmail);
    },

    async retractAnnouncement(id: number) {
      const card = await repo.findAnnouncement(id);
      if (!card) throw AppError.notFound("Announcement");
      if (!card.retracted_at) await repo.retractAnnouncement(id);
      const after = await repo.findAnnouncement(id);
      return toAnnouncement(after ?? card);
    },

    async health(): Promise<AdminHealth> {
      const checkedAt = now();

      const started = performance.now();
      let database: AdminHealth["database"];
      try {
        await repo.ping();
        database = {
          ok: true,
          latencyMs: Math.round(performance.now() - started),
          error: null,
        };
      } catch (error) {
        database = {
          ok: false,
          latencyMs: null,
          error: errorText(error),
        };
      }

      // Everything below reads the database, so it only runs if that is up.
      const [usage, errors, size] = database.ok
        ? await Promise.all([
            igdbUsage(),
            repo.serverErrorStats(
              new Date(checkedAt.getTime() - DAY_MS).toISOString(),
            ),
            databaseSize(checkedAt),
          ])
        : [null, { count: 0, lastAt: null }, null];

      return {
        checkedAt: checkedAt.toISOString(),
        api: {
          ok: true,
          uptimeSeconds: Math.round((checkedAt.getTime() - bootedAt) / 1000),
          commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
          region: process.env.VERCEL_REGION ?? null,
          node: process.version,
        },
        database: { ...database, size },
        igdb: {
          configured: provider.isConfigured,
          todayRequests: usage?.todayRequests ?? 0,
          todayFailures: usage?.todayFailures ?? 0,
          lastRequestAt: usage?.lastRequestAt ?? null,
          lastFailureAt: usage?.lastFailureAt ?? null,
          lastError: usage?.lastError ?? null,
        },
        errors: { last24h: errors.count, lastAt: errors.lastAt },
      };
    },

    async databaseTables(): Promise<AdminDatabaseTable[]> {
      return (await repo.databaseTables(TABLES_SHOWN)).map((t) => ({
        name: t.name,
        bytes: Number(t.bytes),
        indexBytes: Number(t.index_bytes),
        rows: Number(t.row_count),
      }));
    },

    async glance(): Promise<AdminGlance> {
      const at = now();
      const season = wrappedSeasonAt(at);
      const [sent, latest, publishedAt, opened] = await Promise.all([
        emails.lastDay(at),
        repo.latestAnnouncement(),
        season === null
          ? null
          : repo.getSetting<string>(wrappedPublishedKey(season)),
        season === null ? [] : deps.wrapped.openedOwn(season),
      ]);
      const announcement = latest && toAnnouncement(latest);
      return {
        emails: sent,
        announcement: announcement && {
          title: announcement.title,
          createdAt: announcement.createdAt,
          recipientCount: announcement.recipientCount,
          readCount: announcement.readCount,
        },
        wrapped:
          season === null
            ? null
            : {
                year: season,
                open: wrappedYearAt(at) === season,
                published: publishedAt !== null,
                opened: opened.length,
              },
      };
    },

    async attention(): Promise<AdminAttention> {
      const at = now();
      const since = new Date(at.getTime() - DAY_MS).toISOString();
      const season = wrappedSeasonAt(at);
      const [
        reports,
        feedback,
        serverErrors,
        clientErrors,
        entries,
        sent,
        wrappedSent,
        threads,
        size,
        failures,
      ] = await Promise.all([
        repo.openReportCount(),
        deps.feedback.unreadCount(),
        repo.errorCount("server", since),
        repo.errorCount("client", since),
        repo.listPatchNoteEntries(),
        repo.standingPatchNoteAnnouncements(),
        season === null
          ? null
          : repo.getSetting<string>(wrappedPublishedKey(season)),
        repo.unansweredThreads(
          new Date(at.getTime() - UNANSWERED_DAYS * DAY_MS).toISOString(),
          UNANSWERED_SHOWN,
        ),
        databaseSize(at),
        repo.jobFailures(jobsSince(at)),
      ]);
      return {
        reports,
        feedback,
        jobs: await undismissedJobs(failures),
        // Each failed job has a line of its own.
        serverErrors:
          serverErrors -
          failures.filter((f) => Date.parse(f.created_at) >= Date.parse(since))
            .length,
        clientErrors,
        patchNotes: waitingPatchNotes(
          entries,
          new Set(sent.flatMap((a) => a.patch_note_message_id ?? [])),
        ),
        // From 1 December until it's sent, so it isn't forgotten.
        wrapped:
          season !== null && wrappedSent === null
            ? { year: season, open: wrappedYearAt(at) === season }
            : null,
        threads: threads.rows.map(({ id, title, author, created_at }) => ({
          id,
          title,
          author,
          createdAt: created_at,
        })),
        threadCount: threads.total,
        databaseFull: size && databaseFull(size.bytes),
      };
    },

    /** Hides a failed job until it next fails. */
    async dismissJob(id: number): Promise<void> {
      const failure = (await repo.jobFailures(jobsSince(now()))).find(
        (f) => f.id === id,
      );
      const job = failure && jobOfPath(failure.path);
      if (!job) throw AppError.notFound("Failed job");
      await repo.setSetting(dismissedKey(job), id);
    },

    async serverErrors(before: number | undefined, limit: number) {
      const rows = await repo.serverErrors(before, limit);
      return toCursorPage(rows, limit, toServerError);
    },

    async clientErrors(before: number | undefined, limit: number) {
      const rows = await repo.clientErrors(before, limit);
      return toCursorPage(rows, limit, toClientError);
    },
  };
};

export type AdminService = ReturnType<typeof createAdminService>;
