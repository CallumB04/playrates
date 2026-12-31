import {
  ADMIN_PERIOD_FIELDS,
  ANNOUNCEMENT_TONES,
  activityGroupOf,
  firstHeading,
  levelFor,
  gameEventGroupOf,
  patchNotePath,
  type AdminPatchNote,
  type AdminProgress,
  type RichTextDoc,
  type AdminActivityEvent,
  type AdminActivityRun,
  type AdminBucket,
  type AdminGameEvent,
  type AdminGameSummary,
  type AdminMetric,
  type AdminMetricDetail,
  type AdminOverview,
  type AdminPeriodFigure,
  type AdminRange,
  type AdminSeriesPoint,
  type AdminTotals,
  type AdminUserSummary,
  type Announcement,
  type AnnouncementTone,
  type IgdbUsage,
  type ServerErrorEntry,
  type ClientErrorEntry,
  type AdminCohorts,
  type AdminEmailMessage,
  type AdminStaying,
  type AdminStayingFigures,
} from "@playrates/shared";
import type {
  AdminCohortRow,
  AdminReturnRow,
  AdminStayingRow,
  AdminActivityFeedRow,
  AdminGameFeedRow,
  AdminSeriesRow,
  AdminUserDirectoryRow,
  AnnouncementCardRow,
  EmailMessageWithMember,
  GameRow,
  IgdbUsageDayRow,
} from "../../types/database.types.js";
import { isOnline, toAccent } from "../profiles/profiles.mapper.js";
import type {
  AdminProgressRow,
  PatchNoteEntryRow,
  ServerErrorRowWithUser,
  ClientErrorRowWithUser,
  ActivityRunRow,
} from "./admin.repository.js";

const DAY_MS = 86_400_000;

/** YYYY-MM-DD, UTC. Every series on the dashboard is in UTC. */
export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

export const addDays = (day: string, days: number): string =>
  isoDay(new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS));

/** The Monday of that day's week, as Postgres's date_trunc('week') has it. */
const weekStart = (day: string): string => {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
};

export interface RangeWindow {
  range: AdminRange;
  bucket: AdminBucket;
  /** First and last bucket of the current period, inclusive. */
  from: string;
  to: string;
  /** Where the equal-length period before it starts. */
  previousFrom: string;
}

const RANGE_DAYS: Record<Exclude<AdminRange, "12m">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

/** A year reads better by week than as 365 bars. */
const WEEKS_IN_YEAR = 52;

export const rangeWindow = (range: AdminRange, today: Date): RangeWindow => {
  const to = isoDay(today);
  if (range === "12m") {
    const from = addDays(weekStart(to), -(WEEKS_IN_YEAR - 1) * 7);
    return {
      range,
      bucket: "week",
      from,
      to,
      previousFrom: addDays(from, -WEEKS_IN_YEAR * 7),
    };
  }
  const days = RANGE_DAYS[range];
  const from = addDays(to, -(days - 1));
  return { range, bucket: "day", from, to, previousFrom: addDays(from, -days) };
};

export const periodChange = (
  current: number,
  previous: number,
): AdminPeriodFigure => ({
  current,
  previous,
  change:
    previous === 0 ? (current === 0 ? 0 : null) : (current - previous) / previous,
});

const toPoint = (row: AdminSeriesRow): AdminSeriesPoint => ({
  bucket: row.bucket,
  signups: row.signups,
  logs: row.logs,
  reviews: row.reviews,
  threads: row.threads,
  messages: row.messages,
  active: row.active,
  activeWeek: row.active_week,
});

/**
 * `rows` spans both periods, oldest first; the current one is handed out as
 * the series, the previous one only as the sums it is compared against.
 */
export const toOverview = (
  window: RangeWindow,
  totals: AdminTotals,
  rows: AdminSeriesRow[],
): AdminOverview => {
  const points = rows.map(toPoint);
  const current = points.filter((p) => p.bucket >= window.from);
  const previous = points.filter((p) => p.bucket < window.from);

  const sum = (list: AdminSeriesPoint[], field: (typeof ADMIN_PERIOD_FIELDS)[number]) =>
    list.reduce((total, p) => total + p[field], 0);

  const period = Object.fromEntries(
    ADMIN_PERIOD_FIELDS.map((field) => [
      field,
      periodChange(sum(current, field), sum(previous, field)),
    ]),
  ) as AdminOverview["period"];

  // A week earlier is seven daily buckets back, or the one weekly bucket.
  const last = points.at(-1);
  const weekBack =
    window.bucket === "week"
      ? points.at(-2)
      : points.find((p) => last && p.bucket === addDays(last.bucket, -7));

  return {
    range: window.range,
    bucket: window.bucket,
    from: window.from,
    to: window.to,
    totals,
    period,
    activeWeek: periodChange(last?.activeWeek ?? 0, weekBack?.activeWeek ?? 0),
    series: current,
  };
};

type RawRanked = { accent?: string | null } & Record<string, unknown>;

/** The SQL already speaks camelCase; this only fixes the accent up and
 *  stamps which metric it is. */
export const toMetricDetail = (
  metric: AdminMetric,
  raw: Record<string, unknown>,
): AdminMetricDetail => {
  if (metric === "users") {
    const mostActive = (raw.mostActive as RawRanked[] | undefined) ?? [];
    return {
      ...(raw as object),
      metric,
      mostActive: mostActive.map((user) => ({
        ...user,
        accent: toAccent(user.accent ?? null),
      })),
    } as AdminMetricDetail;
  }
  return { ...(raw as object), metric } as AdminMetricDetail;
};

const EXCERPT_LIMIT = 280;

const str = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

export const toEmailMessage = (
  row: EmailMessageWithMember,
): AdminEmailMessage => ({
  id: row.id,
  kind: row.kind,
  subject: row.subject,
  to: row.to_address,
  member: row.profiles
    ? {
        id: row.profiles.id,
        username: row.profiles.username,
        avatarUrl: row.profiles.avatar_url,
        accent: toAccent(row.profiles.accent),
      }
    : null,
  status: row.status,
  detail: row.detail,
  sentAt: row.sent_at,
  updatedAt: row.updated_at,
  broadcast: row.broadcast_id !== null,
});

export const toActivityEvent = (row: AdminActivityFeedRow): AdminActivityEvent => ({
  id: row.id,
  kind: row.kind,
  group: activityGroupOf(row.kind),
  createdAt: row.created_at,
  // The id outlives the account; only a live profile has a name to show.
  actor:
    row.actor_id && row.actor_username
      ? {
          id: row.actor_id,
          username: row.actor_username,
          avatarUrl: row.actor_avatar_url,
          accent: toAccent(row.actor_accent),
        }
      : null,
  game:
    row.game_id && row.game_title
      ? { id: row.game_id, title: row.game_title, coverUrl: row.game_cover_url }
      : null,
  subjectId: row.subject_id,
  subjectUsername: row.subject_username,
  excerpt:
    (row.message_excerpt ?? str(row.data.excerpt))?.slice(0, EXCERPT_LIMIT) ??
    null,
  data: row.data,
});

export const toActivityRun = (row: ActivityRunRow): AdminActivityRun[] => {
  const samples = row.samples.map(toActivityEvent);
  const latest = samples[0];
  // Gone between the two reads, with the account it was about.
  if (!latest) return [];
  return [
    {
      latest,
      count: Number(row.events),
      startedAt: row.started_at,
      samples,
    },
  ];
};

export const toGameEvent = (row: AdminGameFeedRow): AdminGameEvent => ({
  id: row.id,
  kind: row.kind,
  group: gameEventGroupOf(row.kind),
  source: row.source,
  createdAt: row.created_at,
  game:
    row.game_id && row.game_title
      ? {
          id: row.game_id,
          title: row.game_title,
          coverUrl: row.game_cover_url,
          isTrending: row.game_is_trending ?? false,
          igdbId: row.game_igdb_id,
        }
      : null,
  actorUsername: row.actor_username,
  data: row.data,
});

export const toGameSummary = (row: GameRow): AdminGameSummary => ({
  id: row.id,
  title: row.title,
  slug: row.slug,
  coverUrl: row.box_art_url ?? row.cover_url,
  igdbId: row.igdb_id,
  isTrending: row.is_trending,
  releaseDate: row.release_date,
  syncedAt: row.synced_at,
  logCount: row.log_count,
});

export const toUserSummary = (
  row: AdminUserDirectoryRow,
  now = Date.now(),
): AdminUserSummary => ({
  id: row.id,
  username: row.username,
  avatarUrl: row.avatar_url,
  accent: toAccent(row.accent),
  isAdmin: row.is_admin,
  createdAt: row.created_at,
  lastSeenAt: row.last_seen_at,
  onboardedAt: row.onboarded_at,
  // hide_online is for other users; the admin sees who is actually here
  online: isOnline(row.last_seen_at, now),
  logCount: Number(row.log_count),
  reviewCount: Number(row.review_count),
  messageCount: Number(row.message_count),
  friendCount: Number(row.friend_count),
  activeDayCount: Number(row.active_day_count),
});

/** How far back the usage chart looks. */
export const IGDB_USAGE_DAYS = 30;

/** `rows` from the last IGDB_USAGE_DAYS, oldest first. */
export const toIgdbUsage = (rows: IgdbUsageDayRow[], today: Date): IgdbUsage => {
  const day = isoDay(today);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const chartStart = addDays(day, -(IGDB_USAGE_DAYS - 1));
  const days = Array.from({ length: IGDB_USAGE_DAYS }, (_, i) => {
    const d = addDays(chartStart, i);
    const row = byDay.get(d);
    return { day: d, requests: row?.requests ?? 0, failures: row?.failures ?? 0 };
  });

  const latest = (pick: (r: IgdbUsageDayRow) => string | null) =>
    rows.map(pick).filter((v): v is string => v !== null).sort().at(-1) ?? null;
  const lastFailure = [...rows]
    .filter((r) => r.last_failure_at)
    .sort((a, b) => (a.last_failure_at! < b.last_failure_at! ? -1 : 1))
    .at(-1);

  return {
    todayRequests: byDay.get(day)?.requests ?? 0,
    todayFailures: byDay.get(day)?.failures ?? 0,
    days,
    lastRequestAt: latest((r) => r.last_request_at),
    lastFailureAt: lastFailure?.last_failure_at ?? null,
    lastError: lastFailure?.last_error ?? null,
  };
};

const toTone = (tone: string): AnnouncementTone =>
  (ANNOUNCEMENT_TONES as readonly string[]).includes(tone)
    ? (tone as AnnouncementTone)
    : "info";

export const toAnnouncement = (row: AnnouncementCardRow): Announcement => ({
  id: row.id,
  tone: toTone(row.tone),
  title: row.title,
  body: row.body,
  link: row.link_path,
  createdAt: row.created_at,
  retractedAt: row.retracted_at,
  recipientCount: row.recipient_count,
  readCount: Number(row.read_count),
  emailedAt: row.emailed_at ?? null,
});

/** An entry is named by its first h1; failing that, by whatever heading
 *  comes first, since the editor lets a release be headed at any level. */
export const patchNoteTitle = (body: unknown): string | null => {
  const doc = body as RichTextDoc | null;
  if (!doc || !Array.isArray(doc.content)) return null;
  return firstHeading(doc, 1) ?? firstHeading(doc);
};

export const toPatchNote = (
  entry: PatchNoteEntryRow,
  announcement: AnnouncementCardRow | undefined,
): AdminPatchNote => ({
  messageId: entry.id,
  threadId: entry.thread_id,
  title: patchNoteTitle(entry.body),
  createdAt: entry.created_at,
  editedAt: entry.edited_at,
  link: patchNotePath(entry.thread_id, entry.id),
  announcement: announcement ? toAnnouncement(announcement) : null,
});

/** Entries posted since the newest one that went out, so an entry passed
 *  over long ago doesn't keep asking. Entries come newest first. */
export const waitingPatchNotes = (
  entries: Pick<PatchNoteEntryRow, "id">[],
  sentIds: ReadonlySet<number>,
): number => {
  const newestSent = entries.findIndex((e) => sentIds.has(e.id));
  return newestSent === -1 ? entries.length : newestSent;
};

export const toServerError = (row: ServerErrorRowWithUser): ServerErrorEntry => ({
  id: row.id,
  status: row.status,
  code: row.code,
  method: row.method,
  path: row.path,
  message: row.message,
  requestId: row.request_id,
  userId: row.user_id,
  username: row.username,
  stack: row.stack,
  createdAt: row.created_at,
});

const toStayingFigures = (row: AdminStayingRow): AdminStayingFigures => ({
  joined: row.joined,
  onboarded: row.onboarded,
  loggedThree: row.logged_three,
  backWeek: { of: row.week_due, back: row.back_week },
  backMonth: { of: row.month_due, back: row.back_month },
});

export const toStaying = (
  range: AdminRange,
  current: AdminStayingRow,
  previous: AdminStayingRow,
  curve: AdminReturnRow[],
): AdminStaying => ({
  range,
  current: toStayingFigures(current),
  previous: toStayingFigures(previous),
  invited: {
    joined: current.invited,
    backWeek: { of: current.invited_week_due, back: current.invited_back_week },
  },
  curve: curve.map((row) => ({
    day: row.day,
    everyone: { of: row.due, back: row.back },
    invited: { of: row.invited_due, back: row.invited_back },
  })),
});

export const toCohorts = (rows: AdminCohortRow[]): AdminCohorts => {
  const sum = (field: keyof Omit<AdminCohortRow, "week">) =>
    rows.reduce((total, row) => total + row[field], 0);
  return {
    weeks: rows.map((row) => ({
      week: row.week,
      signedUp: row.signed_up,
      onboarded: row.onboarded,
      loggedThree: row.logged_three,
      backWeek: { of: row.week_due, back: row.back_week },
      backMonth: { of: row.month_due, back: row.back_month },
    })),
    referrals: {
      joined: sum("referred"),
      onboarded: sum("referred_onboarded"),
      gotGoing: sum("referred_going"),
      backWeek: {
        of: sum("referred_week_due"),
        back: sum("referred_back_week"),
      },
    },
  };
};

export const toClientError = (
  row: ClientErrorRowWithUser,
): ClientErrorEntry => ({
  id: row.id,
  message: row.message,
  stack: row.stack,
  path: row.path,
  userAgent: row.user_agent,
  build: row.build,
  userId: row.user_id,
  username: row.username,
  createdAt: row.created_at,
});

/** Pages fetched one past the limit: the extra row only says there is more. */
export const toCursorPage = <Row extends { id: number }, T>(
  rows: Row[],
  limit: number,
  map: (row: Row) => T,
): { data: T[]; nextBefore: number | null } => {
  const page = rows.slice(0, limit);
  return {
    data: page.map(map),
    nextBefore: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
  };
};

/** The level bands the Progress view counts members in. */
export const LEVEL_BANDS = [
  { label: "1 to 4", from: 1, to: 4 },
  { label: "5 to 9", from: 5, to: 9 },
  { label: "10 to 19", from: 10, to: 19 },
  { label: "20 to 29", from: 20, to: 29 },
  { label: "30 to 49", from: 30, to: 49 },
  { label: "50 and up", from: 50, to: Infinity },
];

/** Postgres hands sums and counts back as strings past int4: all numbers here. */
const n = (value: unknown): number => Number(value ?? 0);

export const toAdminProgress = (row: AdminProgressRow): AdminProgress => {
  const levels = row.xps.map((xp) => levelFor(n(xp)).level);
  const members = n(row.members);
  return {
    members,
    xp: {
      total: row.xps.reduce((sum, xp) => sum + n(xp), 0),
      average: members
        ? Math.round(row.xps.reduce((sum, xp) => sum + n(xp), 0) / members)
        : 0,
      lastWeek: n(row.xp_last_week),
    },
    tokens: {
      held: n(row.tokens_held),
      earned: n(row.tokens_earned),
      spent: n(row.tokens_spent),
      gifted: n(row.tokens_gifted),
    },
    levels: LEVEL_BANDS.map((band) => ({
      label: band.label,
      members: levels.filter((l) => l >= band.from && l <= band.to).length,
    })),
    topPlayers: row.top.map((p) => ({
      username: p.username,
      avatarUrl: p.avatar_url,
      accent: toAccent(p.accent),
      level: levelFor(n(p.xp)).level,
      xp: n(p.xp),
    })),
    xpBySource: row.xp_by_source
      .map((s) => ({ source: s.source, xp: n(s.xp), events: n(s.events) }))
      .sort((a, b) => b.xp - a.xp),
    badges: row.badges.map((b) => ({
      badge: b.badge,
      metal: n(b.metal),
      holders: n(b.holders),
    })),
    shop: row.shop
      .map((s) => ({ item: s.item, sold: n(s.sold), tokens: n(s.tokens) }))
      .sort((a, b) => b.tokens - a.tokens),
    reactions: row.reactions
      .map((r) => ({ reaction: r.reaction, count: n(r.count) }))
      .sort((a, b) => b.count - a.count),
    tasks: { thisWeek: n(row.tasks_week), thisMonth: n(row.tasks_month) },
    referrals: {
      joined: n(row.referrals_joined),
      active: n(row.referrals_active),
    },
    setupDone: n(row.setup_done),
    revealWaiting: n(row.reveal_waiting),
  };
};
