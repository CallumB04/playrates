import {
  ACTIVITY_GROUPS,
  GAME_EVENT_GROUPS,
  type AdminActivityQuery,
  type AdminBucket,
  type AdminGameEventsQuery,
  type AdminMetric,
  type AdminTotals,
  type AdminUserSummary,
  type AdminUsersQuery,
  type AnnouncementInput,
} from "@playrates/shared";
import type { Db } from "../../config/supabase.js";

/** The activity filters as the database takes them: a period is a time. */
export interface ActivityScopeFilter {
  userId?: string;
  gameId?: number;
  /** ISO; nothing older. */
  since?: string;
}
/** One run as the database gathers it, with its newest few events. */
export interface ActivityRunRow {
  latest_id: number;
  events: number;
  started_at: string;
  samples: AdminActivityFeedRow[];
}

export type ActivityFilter = Omit<
  AdminActivityQuery,
  "period" | "userId" | "gameId"
> &
  ActivityScopeFilter;
import { likeTerm } from "../../lib/likeTerm.js";
import type {
  AdminActivityFeedRow,
  AdminGameFeedRow,
  AdminSeriesRow,
  AdminUserDirectoryRow,
  AnnouncementCardRow,
  AnnouncementRow,
  IgdbUsageDayRow,
  ServerErrorRow,
  ClientErrorRow,
  AdminCohortRow,
  AdminReturnRow,
  AdminStayingRow,
} from "../../types/database.types.js";

export interface ClientErrorRowWithUser extends ClientErrorRow {
  username: string | null;
}

export interface ServerErrorRowWithUser extends ServerErrorRow {
  username: string | null;
}

/** A standing entry in the patch notes: top-level and not deleted. */
export interface PatchNoteEntryRow {
  id: number;
  thread_id: number;
  body: unknown;
  patch_note?: unknown;
  created_at: string;
  edited_at: string | null;
}

/** What admin_progress returns, before the mapper shapes it. */
export interface AdminProgressRow {
  members: number;
  xps: number[];
  xp_last_week: number;
  tokens_held: number;
  tokens_earned: number;
  tokens_spent: number;
  tokens_gifted: number;
  top: {
    username: string;
    avatar_url: string | null;
    accent: string | null;
    xp: number;
  }[];
  xp_by_source: { source: string; xp: number; events: number }[];
  badges: { badge: string; metal: number; holders: number }[];
  shop: { item: string; sold: number; tokens: number }[];
  reactions: { reaction: string; count: number }[];
  tasks_week: number;
  tasks_month: number;
  referrals_joined: number;
  referrals_active: number;
  setup_done: number;
  reveal_waiting: number;
}

export interface PrunedRows {
  serverErrors: number;
  clientErrors: number;
  gameEvents: number;
  emailMessages: number;
  notifications: number;
}

export interface AdminRepository {
  ping(): Promise<void>;
  /** Deletes a batch of old error and game-event rows; how many of each. */
  pruneOldRows(): Promise<PrunedRows>;
  totals(): Promise<AdminTotals>;
  progress(): Promise<AdminProgressRow>;
  /** Signup weeks, newest first, the current one included. */
  cohorts(weeks: number): Promise<AdminCohortRow[]>;
  /** How the people who joined between two days got on. */
  staying(from: string, to: string): Promise<AdminStayingRow>;
  /** For each day after joining, up to `days`, how many came back. */
  returnCurve(
    from: string,
    to: string,
    days: number,
  ): Promise<AdminReturnRow[]>;
  /** Inclusive dates, YYYY-MM-DD. */
  series(
    from: string,
    to: string,
    bucket: AdminBucket,
  ): Promise<AdminSeriesRow[]>;
  metricDetail(
    metric: AdminMetric,
    from: string,
    to: string,
  ): Promise<Record<string, unknown>>;

  /** Newest first, one more than `limit` so the caller knows if there is more. */
  activity(query: ActivityFilter): Promise<AdminActivityFeedRow[]>;
  /** The same, each person's day of one kind of thing as one. */
  activityRuns(
    query: ActivityFilter & { zone: string },
  ): Promise<ActivityRunRow[]>;
  /** What's in the run whose newest event is this one, newest first, one
   *  more than `limit`. */
  activityRun(
    latestId: number,
    query: Omit<ActivityScopeFilter, "userId"> & {
      zone: string;
      before?: number;
      limit: number;
    },
  ): Promise<AdminActivityFeedRow[]>;
  /** Events of each kind in a scope. */
  activityCounts(scope: ActivityScopeFilter): Promise<Record<string, number>>;
  gameEvents(query: AdminGameEventsQuery): Promise<AdminGameFeedRow[]>;

  users(
    query: AdminUsersQuery,
    from: number,
    to: number,
  ): Promise<{ rows: AdminUserDirectoryRow[]; total: number }>;
  userById(id: string): Promise<AdminUserDirectoryRow | null>;
  /** Where each of these people is on their way in, and what they said
   *  brings them here, by id. */
  joinSteps(
    ids: string[],
  ): Promise<Map<string, Pick<AdminUserSummary, "step" | "aim">>>;

  /** Days on or after `from`, oldest first. */
  igdbUsage(from: string): Promise<IgdbUsageDayRow[]>;
  /** Days a person used PlayRates on or after `from`, oldest first. */
  userActiveDays(id: string, from: string): Promise<string[]>;

  getSetting<T>(key: string): Promise<T | null>;
  setSetting(key: string, value: unknown): Promise<void>;
  /** Sets it only if it isn't set. Whether this call did: of two at once,
   *  one. */
  claimSetting(key: string, value: unknown): Promise<boolean>;
  clearSetting(key: string): Promise<void>;

  serverErrors(
    before: number | undefined,
    limit: number,
  ): Promise<ServerErrorRowWithUser[]>;
  serverErrorStats(
    since: string,
  ): Promise<{ count: number; lastAt: string | null }>;
  /** Errors of a kind kept since `since`. */
  errorCount(kind: "server" | "client", since: string): Promise<number>;
  /** Each failed part of a scheduled job since `since`, newest first. */
  jobFailures(
    since: string,
  ): Promise<Pick<ServerErrorRow, "id" | "path" | "created_at">[]>;
  /** Members' threads since `since` that nobody else has posted in, and how
   *  many there are in all. */
  unansweredThreads(
    since: string,
    limit: number,
  ): Promise<{
    rows: { id: number; title: string; author: string; created_at: string }[];
    total: number;
  }>;
  databaseBytes(): Promise<number>;
  /** Keeps today's size, over any kept earlier today. */
  recordDatabaseSize(): Promise<number>;
  /** The biggest tables, indexes and all, largest first. */
  databaseTables(
    limit: number,
  ): Promise<
    { name: string; bytes: number; index_bytes: number; row_count: number }[]
  >;
  /** Sizes kept on or after `from`, oldest first. */
  databaseSizes(from: string): Promise<{ day: string; bytes: number }[]>;
  /** Reports still waiting to be handled. */
  openReportCount(): Promise<number>;
  /** Who gets the alerts. */
  adminIds(): Promise<string[]>;
  recordClientError(
    row: Omit<ClientErrorRow, "id" | "created_at">,
  ): Promise<void>;
  clientErrors(
    before: number | undefined,
    limit: number,
  ): Promise<ClientErrorRowWithUser[]>;

  listAnnouncements(): Promise<AnnouncementCardRow[]>;
  /** The newest one not taken back. */
  latestAnnouncement(): Promise<AnnouncementCardRow | null>;
  findAnnouncement(id: number): Promise<AnnouncementCardRow | null>;
  createAnnouncement(
    input: AnnouncementInput,
    sentBy: string,
    patchNoteMessageId?: number,
  ): Promise<AnnouncementRow>;
  /** Delivers to every account, returning how many it reached. */
  broadcastAnnouncement(id: number): Promise<number>;
  /** It went out by email too, as this Resend broadcast where there was
   *  one. */
  markAnnouncementEmailed(
    id: number,
    broadcastId: string | null,
  ): Promise<void>;
  /** Takes every copy back out of every inbox. */
  retractAnnouncement(id: number): Promise<void>;

  /** Newest first. */
  listPatchNoteEntries(): Promise<PatchNoteEntryRow[]>;
  findPatchNoteEntry(messageId: number): Promise<PatchNoteEntryRow | null>;
  /** Announcements of patch-notes entries that have not been taken back. */
  standingPatchNoteAnnouncements(): Promise<AnnouncementCardRow[]>;
}

export const announcementKey = (id: number): string => `announcement:${id}`;

const USER_SORT: Record<AdminUsersQuery["sort"], keyof AdminUserDirectoryRow> =
  {
    recent: "last_seen_at",
    joined: "created_at",
    active: "active_day_count",
    logs: "log_count",
  };

/** Newest first, with the username of whoever hit each one. */
const errorLog = async <Row extends { id: number; user_id: string | null }>(
  db: Db,
  table: "server_errors" | "client_errors",
  before: number | undefined,
  limit: number,
): Promise<(Row & { username: string | null })[]> => {
  let builder = db
    .from(table)
    .select("*")
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (before) builder = builder.lt("id", before);

  const { data, error } = await builder;
  if (error) throw error;
  const rows = (data ?? []) as Row[];

  // No foreign key to embed through: the log outlives the accounts in it.
  const ids = [
    ...new Set(rows.map((r) => r.user_id).filter(Boolean)),
  ] as string[];
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("id, username")
      .in("id", ids);
    if (profileError) throw profileError;
    for (const p of profiles ?? [])
      names.set(p.id as string, p.username as string);
  }

  return rows.map((row) => ({
    ...row,
    username: row.user_id ? (names.get(row.user_id) ?? null) : null,
  }));
};

const feedByIds = async (
  db: Db,
  ids: number[],
): Promise<AdminActivityFeedRow[]> => {
  if (ids.length === 0) return [];
  const { data, error } = await db
    .from("admin_activity_feed")
    .select("*")
    .in("id", ids)
    .order("id", { ascending: false });
  if (error) throw error;
  return (data ?? []) as AdminActivityFeedRow[];
};

/** A count a kind, as both activity functions answer. */
const byKind = <K extends string>(
  data: unknown,
  column: K,
): Record<string, number> =>
  Object.fromEntries(
    ((data ?? []) as ({ kind: string } & Record<K, number>)[]).map((r) => [
      r.kind,
      Number(r[column]),
    ]),
  );

export const createAdminRepository = (db: Db): AdminRepository => ({
  async pruneOldRows() {
    const { data, error } = await db.rpc("prune_old_rows");
    if (error) throw error;
    return data as PrunedRows;
  },

  async ping() {
    const { error } = await db
      .from("profiles")
      .select("id", { head: true, count: "exact" })
      .limit(1);
    if (error) throw error;
  },

  async totals() {
    const { data, error } = await db.rpc("admin_totals");
    if (error) throw error;
    return data as AdminTotals;
  },

  async progress() {
    const { data, error } = await db.rpc("admin_progress");
    if (error) throw error;
    return data as AdminProgressRow;
  },

  async staying(from, to) {
    const { data, error } = await db.rpc("admin_staying", {
      p_from: from,
      p_to: to,
    });
    if (error) throw error;
    return ((data ?? []) as AdminStayingRow[])[0]!;
  },

  async returnCurve(from, to, days) {
    const { data, error } = await db.rpc("admin_return_curve", {
      p_from: from,
      p_to: to,
      p_days: days,
    });
    if (error) throw error;
    return (data ?? []) as AdminReturnRow[];
  },

  async cohorts(weeks) {
    const { data, error } = await db.rpc("admin_cohorts", { p_weeks: weeks });
    if (error) throw error;
    return (data ?? []) as AdminCohortRow[];
  },

  async series(from, to, bucket) {
    const { data, error } = await db.rpc("admin_series", {
      p_from: from,
      p_to: to,
      p_bucket: bucket,
    });
    if (error) throw error;
    return (data ?? []) as AdminSeriesRow[];
  },

  async metricDetail(metric, from, to) {
    const { data, error } = await db.rpc("admin_metric_detail", {
      p_metric: metric,
      p_from: from,
      p_to: to,
    });
    if (error) throw error;
    return (data ?? {}) as Record<string, unknown>;
  },

  async activity({ before, limit, group, kind, userId, gameId, since }) {
    let builder = db
      .from("admin_activity_feed")
      .select("*")
      .order("id", { ascending: false })
      .limit(limit + 1);
    if (before) builder = builder.lt("id", before);
    if (group) builder = builder.in("kind", [...ACTIVITY_GROUPS[group]]);
    if (kind) builder = builder.eq("kind", kind);
    if (userId) builder = builder.eq("actor_id", userId);
    if (gameId) builder = builder.eq("game_id", gameId);
    if (since) builder = builder.gte("created_at", since);

    const { data, error } = await builder;
    if (error) throw error;
    return (data ?? []) as AdminActivityFeedRow[];
  },

  async activityCounts({ userId, gameId, since }) {
    const { data, error } = await db.rpc("admin_activity_counts", {
      p_since: since ?? null,
      p_user: userId ?? null,
      p_game: gameId ?? null,
    });
    if (error) throw error;
    return byKind(data, "events");
  },


  async activityRuns(query) {
    const { data, error } = await db.rpc("admin_activity_runs", {
      p_since: query.since ?? null,
      p_user: query.userId ?? null,
      p_game: query.gameId ?? null,
      p_kinds: query.kind
        ? [query.kind]
        : query.group
          ? [...ACTIVITY_GROUPS[query.group]]
          : null,
      p_zone: query.zone,
      p_before: query.before ?? null,
      p_limit: query.limit + 1,
    });
    if (error) throw error;
    const runs = (data ?? []) as {
      latest_id: number;
      events: number;
      started_at: string;
      sample_ids: number[];
    }[];
    const rows = new Map(
      (
        await feedByIds(
          db,
          runs.flatMap((r) => r.sample_ids),
        )
      ).map((row) => [row.id, row]),
    );
    return runs.map(({ sample_ids, ...run }) => ({
      ...run,
      samples: sample_ids.flatMap((id) => rows.get(id) ?? []),
    }));
  },

  async activityRun(latestId, { zone, before, limit, gameId, since }) {
    const { data, error } = await db.rpc("admin_activity_run_ids", {
      p_of: latestId,
      p_since: since ?? null,
      p_game: gameId ?? null,
      p_zone: zone,
      p_before: before ?? null,
      p_limit: limit + 1,
    });
    if (error) throw error;
    return feedByIds(
      db,
      ((data ?? []) as { id: number }[]).map((r) => r.id),
    );
  },

  async unansweredThreads(since, limit) {
    const { data, error } = await db.rpc("admin_unanswered_threads", {
      p_since: since,
      p_limit: limit,
    });
    if (error) throw error;
    const rows = data ?? [];
    return { rows, total: Number(rows[0]?.total ?? 0) };
  },

  async databaseBytes() {
    const { data, error } = await db.rpc("database_bytes");
    if (error) throw error;
    return Number(data);
  },

  async recordDatabaseSize() {
    const { data, error } = await db.rpc("record_database_size");
    if (error) throw error;
    return Number(data);
  },

  async databaseTables(limit) {
    const { data, error } = await db.rpc("database_tables", { p_limit: limit });
    if (error) throw error;
    return data ?? [];
  },

  async databaseSizes(from) {
    const { data, error } = await db
      .from("database_sizes")
      .select("day, bytes")
      .gte("day", from)
      .order("day");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      day: r.day as string,
      bytes: Number(r.bytes),
    }));
  },

  async gameEvents({ before, limit, group, gameId }) {
    let builder = db
      .from("admin_game_feed")
      .select("*")
      .order("id", { ascending: false })
      .limit(limit + 1);
    if (before) builder = builder.lt("id", before);
    if (group) builder = builder.in("kind", [...GAME_EVENT_GROUPS[group]]);
    if (gameId) builder = builder.eq("game_id", gameId);

    const { data, error } = await builder;
    if (error) throw error;
    return (data ?? []) as AdminGameFeedRow[];
  },

  async users(query, from, to) {
    let builder = db
      .from("admin_user_directory")
      .select("*", { count: "exact" })
      .order(USER_SORT[query.sort], { ascending: false })
      .order("id")
      .range(from, to);
    if (query.q) builder = builder.ilike("username", likeTerm(query.q));

    const { data, error, count } = await builder;
    if (error) throw error;
    return { rows: (data ?? []) as AdminUserDirectoryRow[], total: count ?? 0 };
  },

  async userById(id) {
    const { data, error } = await db
      .from("admin_user_directory")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data as AdminUserDirectoryRow | null) ?? null;
  },

  async joinSteps(ids) {
    if (ids.length === 0) return new Map();
    const { data, error } = await db.rpc("admin_onboarding_steps", {
      p_users: ids,
    });
    if (error) throw error;
    const rows = data as ({ user_id: string } & Pick<
      AdminUserSummary,
      "step" | "aim"
    >)[];
    return new Map(rows.map(({ user_id, ...row }) => [user_id, row]));
  },

  async igdbUsage(from) {
    const { data, error } = await db
      .from("igdb_usage_days")
      .select("*")
      .gte("day", from)
      .order("day");
    if (error) throw error;
    return (data ?? []) as IgdbUsageDayRow[];
  },

  async userActiveDays(id, from) {
    const { data, error } = await db
      .from("user_active_days")
      .select("day")
      .eq("user_id", id)
      .gte("day", from)
      .order("day");
    if (error) throw error;
    return (data ?? []).map((row) => row.day as string);
  },

  async getSetting<T>(key: string) {
    const { data, error } = await db
      .from("admin_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (error) throw error;
    return ((data?.value as T | undefined) ?? null) as T | null;
  },

  async setSetting(key, value) {
    const { error } = await db
      .from("admin_settings")
      .upsert({ key, value }, { onConflict: "key" });
    if (error) throw error;
  },

  async claimSetting(key, value) {
    const { data, error } = await db
      .from("admin_settings")
      .upsert({ key, value }, { onConflict: "key", ignoreDuplicates: true })
      .select("key");
    if (error) throw error;
    return (data ?? []).length > 0;
  },

  async clearSetting(key) {
    const { error } = await db.from("admin_settings").delete().eq("key", key);
    if (error) throw error;
  },

  async serverErrors(before, limit) {
    return errorLog<ServerErrorRow>(db, "server_errors", before, limit);
  },

  async errorCount(kind, since) {
    const { count, error } = await db
      .from(kind === "server" ? "server_errors" : "client_errors")
      .select("id", { head: true, count: "exact" })
      .gte("created_at", since);
    if (error) throw error;
    return count ?? 0;
  },

  async jobFailures(since) {
    const { data, error } = await db
      .from("server_errors")
      .select("id, path, created_at")
      .eq("code", "job_failed")
      .gte("created_at", since)
      .order("id", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Pick<ServerErrorRow, "id" | "path" | "created_at">[];
  },

  async openReportCount() {
    const { count, error } = await db
      .from("content_reports")
      .select("id", { head: true, count: "exact" })
      .eq("status", "open");
    if (error) throw error;
    return count ?? 0;
  },

  async adminIds() {
    const { data, error } = await db
      .from("profiles")
      .select("id")
      .eq("is_admin", true);
    if (error) throw error;
    return (data ?? []).map((row) => row.id as string);
  },

  async recordClientError(row) {
    const { error } = await db.from("client_errors").insert(row);
    if (error) throw error;
  },

  async clientErrors(before, limit) {
    return errorLog<ClientErrorRow>(db, "client_errors", before, limit);
  },

  async serverErrorStats(since) {
    const [{ count, error }, { data: last, error: lastError }] =
      await Promise.all([
        db
          .from("server_errors")
          .select("id", { head: true, count: "exact" })
          .gte("created_at", since),
        db
          .from("server_errors")
          .select("created_at")
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
    if (error) throw error;
    if (lastError) throw lastError;
    return {
      count: count ?? 0,
      lastAt: (last?.created_at as string | undefined) ?? null,
    };
  },

  async listAnnouncements() {
    const { data, error } = await db
      .from("announcement_cards")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as AnnouncementCardRow[];
  },

  async latestAnnouncement() {
    const { data, error } = await db
      .from("announcement_cards")
      .select("*")
      .is("retracted_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as AnnouncementCardRow | null) ?? null;
  },

  async findAnnouncement(id) {
    const { data, error } = await db
      .from("announcement_cards")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data as AnnouncementCardRow | null) ?? null;
  },

  async createAnnouncement(input, sentBy, patchNoteMessageId) {
    const { data, error } = await db
      .from("announcements")
      .insert({
        tone: input.tone,
        title: input.title,
        body: input.body,
        link_path: input.link,
        sent_by: sentBy,
        patch_note_message_id: patchNoteMessageId ?? null,
      })
      .select("*")
      .single();
    if (error) throw error;
    return data as AnnouncementRow;
  },

  async broadcastAnnouncement(id) {
    const { data, error } = await db.rpc("broadcast_announcement", {
      p_id: id,
    });
    if (error) throw error;
    return (data as number | null) ?? 0;
  },

  async markAnnouncementEmailed(id, broadcastId) {
    const { error } = await db
      .from("announcements")
      .update({
        email_broadcast_id: broadcastId,
        emailed_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) throw error;
  },

  async retractAnnouncement(id) {
    const { error } = await db
      .from("notifications")
      .delete()
      .eq("kind", "announcement")
      .eq("dedupe_key", announcementKey(id));
    if (error) throw error;

    const { error: markError } = await db
      .from("announcements")
      .update({ retracted_at: new Date().toISOString() })
      .eq("id", id);
    if (markError) throw markError;
  },
  async listPatchNoteEntries() {
    const { data, error } = await db
      .from("community_messages")
      .select(
        "id, thread_id, body, patch_note, created_at, edited_at, community_threads!inner(subject_kind)",
      )
      .eq("community_threads.subject_kind", "patch_notes")
      .is("parent_id", null)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (error) throw error;
    return (
      (data ?? []) as (PatchNoteEntryRow & { community_threads?: unknown })[]
    ).map(({ community_threads: _thread, ...row }) => row);
  },

  async findPatchNoteEntry(messageId) {
    const { data, error } = await db
      .from("community_messages")
      .select(
        "id, thread_id, body, patch_note, created_at, edited_at, community_threads!inner(subject_kind)",
      )
      .eq("id", messageId)
      .eq("community_threads.subject_kind", "patch_notes")
      .is("parent_id", null)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { community_threads: _thread, ...row } = data as PatchNoteEntryRow & {
      community_threads?: unknown;
    };
    return row;
  },

  async standingPatchNoteAnnouncements() {
    const { data, error } = await db
      .from("announcement_cards")
      .select("*")
      .not("patch_note_message_id", "is", null)
      .is("retracted_at", null);
    if (error) throw error;
    return (data ?? []) as AnnouncementCardRow[];
  },
});
