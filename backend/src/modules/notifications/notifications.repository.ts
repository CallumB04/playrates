import type { NotificationKind } from "@playrates/shared";
import { allPages } from "../../lib/allPages.js";
import { leaveOut } from "../../lib/leaveOut.js";
import type { Db } from "../../config/supabase.js";
import type { NotificationRow } from "../../types/database.types.js";
import type { FriendProfileRow } from "../friends/friends.repository.js";

export interface NotificationRowWithActor extends NotificationRow {
  actor?: FriendProfileRow | null;
}

const SELECT_WITH_ACTOR = `
    *,
    actor:profiles!notifications_actor_id_fkey(id, username, avatar_url, accent, bio, last_seen_at, hide_online)
`;

/** What a kind supplies when it raises one. The row's own bookkeeping —
 *  timestamps, read and archived state — is the table's business. */
export interface NotificationDraft {
  userId: string;
  /** Typed, so the open `kind` column can only ever take a kind the shared
   *  contract declares. */
  kind: NotificationKind;
  actorId?: string | null;
  data?: Record<string, unknown>;
  /** Identifies the subject. Re-raising the same key resurfaces the row it
   *  already has rather than adding a second. */
  dedupeKey?: string | null;
}

/** `without` on a read leaves out what these people raised: a block hides
 *  what came before it too, and gives it back when it's lifted. */
export interface NotificationsRepository {
  listForUser(
    userId: string,
    archived: boolean,
    from: number,
    to: number,
    without?: ReadonlySet<string>,
  ): Promise<{ rows: NotificationRowWithActor[]; total: number }>;
  countUnread(userId: string, without?: ReadonlySet<string>): Promise<number>;
  /** Unread, in the inbox, and raised after `since`: what's new since the
   *  bell was last opened. Every unread one when it never has been. */
  countUnseen(
    userId: string,
    since: string | null,
    without?: ReadonlySet<string>,
  ): Promise<number>;
  /** When they last opened the bell (null if never), and their time zone,
   *  which decides what counts as one day in it. */
  bellOwner(
    userId: string,
  ): Promise<{ seenAt: string | null; timezone: string | null }>;
  /** Enough of each unread inbox row to tell which share a row. */
  unreadForRows(
    userId: string,
    without?: ReadonlySet<string>,
  ): Promise<
    {
      id: number;
      kind: string;
      created_at: string;
      actor_id: string | null;
      thread_id: number | null;
      reason: string | null;
    }[]
  >;
  markSeen(userId: string): Promise<void>;
  /** Who sent the unread friend requests still in the inbox. */
  unreadRequestActors(userId: string): Promise<string[]>;
  findById(id: number): Promise<NotificationRow | null>;
  update(
    id: number,
    patch: Partial<NotificationRow>,
  ): Promise<NotificationRowWithActor>;
  /** These of the caller's, less the requests from `keepRequestsFrom`. */
  updateMany(
    userId: string,
    ids: number[],
    patch: Partial<NotificationRow>,
    keepRequestsFrom: string[],
  ): Promise<void>;
  raise(draft: NotificationDraft): Promise<void>;
  /** Raises each one only if nothing is under its key already, read or
   *  not, so a scheduled job can run twice without nagging. How many were
   *  new. */
  raiseOnce(drafts: NotificationDraft[]): Promise<NotificationDraft[]>;
  /** Leaves alone the friend requests from `keepRequestsFrom`, which are
   *  still waiting on an answer. */
  markAllRead(
    userId: string,
    keepRequestsFrom: string[],
    /** Only these, where given; the caller's own either way. */
    ids?: number[],
  ): Promise<void>;
  /** Files away the inbox's read rows. Unread ones stay, so one that lands
   *  as the button is pressed is not archived unseen; so do the requests
   *  from `keepRequestsFrom`. */
  archiveAllRead(userId: string, keepRequestsFrom: string[]): Promise<void>;
  /** No-op when the user has no notification under that key. */
  markReadByKey(userId: string, dedupeKey: string): Promise<void>;
  /** A friend joined during a giveaway: one row that counts up while
   *  unread, and a new one after. Returns the count. */
  bumpGiveawayFriends(
    userId: string,
    eventId: number,
    username: string,
    data: Record<string, unknown>,
  ): Promise<number>;
  /** A followed thread's row: counts up while unread, or starts again at
   *  one. Returns the count, so the first of a batch can email. `actorId`
   *  is who posted, for the blocks around it; the row keeps no actor. */
  bumpFollowedThread(
    userId: string,
    dedupeKey: string,
    data: Record<string, unknown>,
    actorId: string,
  ): Promise<number>;
  /** Raises the milestone, or moves an existing one up to it. A milestone
   *  already reached, or passed, is left alone. */
  raiseMilestone(
    userId: string,
    kind:
      | "community_upvote_milestone"
      | "review_upvote_milestone"
      | "list_upvote_milestone"
      | "gaming_25_love_milestone",
    dedupeKey: string,
    milestone: number,
    data: Record<string, unknown>,
  ): Promise<void>;
  /** Who has one under that key, read or not. */
  holdersOf(dedupeKey: string): Promise<string[]>;
  /** Whoever it was raised for: the subject is gone. */
  removeByKey(dedupeKey: string): Promise<void>;
}

/** Postgres' unique_violation. The insert in `raise` races against itself
 *  whenever the same notification is raised twice at once. */
const UNIQUE_VIOLATION = "23505";

/** Everything but friend requests from these people, as a PostgREST
 *  filter. Ids are UUIDs, so they are safe inside the string. */
const exceptRequestsFrom = (ids: string[]): string =>
  `kind.neq.friend_request,actor_id.not.in.(${ids.join(",")})`;

/** Everything not raised by these people, as a PostgREST filter: most kinds
 *  have no one behind them, and a null is never "not in" a list. */
const exceptFrom = (people?: ReadonlySet<string>): string | null => {
  const out = leaveOut(people);
  return out && `actor_id.is.null,actor_id.not.in.${out}`;
};

export const createNotificationsRepository = (
  db: Db,
): NotificationsRepository => ({
  async listForUser(userId, archived, from, to, without) {
    let builder = db
      .from("notifications")
      .select(SELECT_WITH_ACTOR, { count: "exact" })
      .eq("user_id", userId);
    const except = exceptFrom(without);
    if (except) builder = builder.or(except);

    const { data, error, count } = await (
      archived
        ? builder.not("archived_at", "is", null)
        : builder.is("archived_at", null)
    )
      // id breaks ties: the backfill gave everyone the same created_at, and
      // without a second key those pages repeat and skip rows.
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);

    if (error) throw error;
    return {
      rows: (data ?? []) as NotificationRowWithActor[],
      total: count ?? 0,
    };
  },

  async countUnread(userId, without) {
    let builder = db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null)
      .is("archived_at", null);
    const except = exceptFrom(without);
    if (except) builder = builder.or(except);
    const { count, error } = await builder;
    if (error) throw error;
    return count ?? 0;
  },

  async countUnseen(userId, since, without) {
    let builder = db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null)
      .is("archived_at", null);
    if (since) builder = builder.gt("created_at", since);
    const except = exceptFrom(without);
    if (except) builder = builder.or(except);
    const { count, error } = await builder;
    if (error) throw error;
    return count ?? 0;
  },

  async bellOwner(userId) {
    const { data, error } = await db
      .from("profiles")
      .select("notifications_seen_at, timezone")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    const row = data as {
      notifications_seen_at: string | null;
      timezone: string | null;
    } | null;
    return {
      seenAt: row?.notifications_seen_at ?? null,
      timezone: row?.timezone ?? null,
    };
  },

  async unreadForRows(userId, without) {
    let builder = db
      .from("notifications")
      .select("id, kind, created_at, actor_id, data")
      .eq("user_id", userId)
      .is("read_at", null)
      .is("archived_at", null);
    const except = exceptFrom(without);
    if (except) builder = builder.or(except);
    const { data, error } = await builder;
    if (error) throw error;
    return (
      (data ?? []) as {
        id: number;
        kind: string;
        created_at: string;
        actor_id: string | null;
        data: { threadId?: number; reason?: string } | null;
      }[]
    ).map((r) => ({
      id: r.id,
      kind: r.kind,
      created_at: r.created_at,
      actor_id: r.actor_id,
      thread_id: r.data?.threadId ?? null,
      reason: r.data?.reason ?? null,
    }));
  },

  async markSeen(userId) {
    const { error } = await db
      .from("profiles")
      .update({ notifications_seen_at: new Date().toISOString() })
      .eq("id", userId);
    if (error) throw error;
  },

  async findById(id) {
    const { data, error } = await db
      .from("notifications")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data as NotificationRow | null) ?? null;
  },

  async update(id, patch) {
    const { data, error } = await db
      .from("notifications")
      .update(patch)
      .eq("id", id)
      .select(SELECT_WITH_ACTOR)
      .single();
    if (error) throw error;
    return data as NotificationRowWithActor;
  },

  async raise({ userId, kind, actorId = null, data = {}, dedupeKey = null }) {
    const { error } = await db.from("notifications").insert({
      user_id: userId,
      kind,
      actor_id: actorId,
      data,
      dedupe_key: dedupeKey,
    });

    if (!error) return;
    // The dedupe index is partial, which rules out PostgREST's upsert: an
    // ON CONFLICT arbiter can only infer a partial index when the statement
    // repeats its predicate, and PostgREST has no way to write one.
    if (error.code !== UNIQUE_VIOLATION || !dedupeKey) throw error;

    const { error: resurfaceError } = await db
      .from("notifications")
      .update({
        actor_id: actorId,
        data,
        read_at: null,
        archived_at: null,
        // Back to the top of the inbox — it is news again.
        created_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .eq("dedupe_key", dedupeKey);
    if (resurfaceError) throw resurfaceError;
  },

  async holdersOf(dedupeKey) {
    const rows = await allPages(async (from, to) => {
      const { data, error } = await db
        .from("notifications")
        .select("user_id")
        .eq("dedupe_key", dedupeKey)
        .order("user_id")
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as { user_id: string }[];
    });
    return rows.map((r) => r.user_id);
  },

  async raiseOnce(drafts) {
    if (drafts.length === 0) return [];
    const { data, error } = await db.rpc("raise_notifications_once_new", {
      p_rows: drafts.map((d) => ({
        user_id: d.userId,
        kind: d.kind,
        actor_id: d.actorId ?? null,
        data: d.data ?? {},
        dedupe_key: d.dedupeKey ?? null,
      })),
    });
    if (error) throw error;
    const added = new Set(
      ((data ?? []) as { user_id: string; kind: string; dedupe_key: string | null }[]).map(
        (r) => `${r.user_id}|${r.kind}|${r.dedupe_key ?? ""}`,
      ),
    );
    return drafts.filter((d) =>
      added.has(`${d.userId}|${d.kind}|${d.dedupeKey ?? ""}`),
    );
  },

  async updateMany(userId, ids, patch, keepRequestsFrom) {
    let query = db
      .from("notifications")
      .update(patch)
      .eq("user_id", userId)
      .in("id", ids);
    if (keepRequestsFrom.length > 0) {
      query = query.or(exceptRequestsFrom(keepRequestsFrom));
    }
    const { error } = await query;
    if (error) throw error;
  },

  async markAllRead(userId, keepRequestsFrom, ids) {
    let query = db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null)
      .is("archived_at", null);
    if (ids) query = query.in("id", ids);
    if (keepRequestsFrom.length > 0) {
      query = query.or(exceptRequestsFrom(keepRequestsFrom));
    }
    const { error } = await query;
    if (error) throw error;
  },

  async archiveAllRead(userId, keepRequestsFrom) {
    let query = db
      .from("notifications")
      .update({ archived_at: new Date().toISOString() })
      .eq("user_id", userId)
      .not("read_at", "is", null)
      .is("archived_at", null);
    if (keepRequestsFrom.length > 0) {
      query = query.or(exceptRequestsFrom(keepRequestsFrom));
    }
    const { error } = await query;
    if (error) throw error;
  },

  async unreadRequestActors(userId) {
    const { data, error } = await db
      .from("notifications")
      .select("actor_id")
      .eq("user_id", userId)
      .eq("kind", "friend_request")
      .is("read_at", null)
      .is("archived_at", null);
    if (error) throw error;
    return ((data ?? []) as { actor_id: string | null }[])
      .map((row) => row.actor_id)
      .filter((id): id is string => id !== null);
  },

  async bumpFollowedThread(userId, dedupeKey, data) {
    const { data: count, error } = await db.rpc("bump_followed_thread", {
      p_user_id: userId,
      p_dedupe_key: dedupeKey,
      p_data: data,
    });
    if (error) throw error;
    return Number(count ?? 1);
  },

  async bumpGiveawayFriends(userId, eventId, username, data) {
    const { data: count, error } = await db.rpc("bump_giveaway_friends", {
      p_user: userId,
      p_event: eventId,
      p_username: username,
      p_data: data,
    });
    if (error) throw error;
    return Number(count ?? 1);
  },

  async raiseMilestone(userId, kind, dedupeKey, milestone, data) {
    const { error } = await db.rpc("raise_upvote_milestone", {
      p_user_id: userId,
      p_kind: kind,
      p_dedupe_key: dedupeKey,
      p_milestone: milestone,
      p_data: data,
    });
    if (error) throw error;
  },

  async removeByKey(dedupeKey) {
    const { error } = await db
      .from("notifications")
      .delete()
      .eq("dedupe_key", dedupeKey);
    if (error) throw error;
  },

  async markReadByKey(userId, dedupeKey) {
    const { error } = await db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("dedupe_key", dedupeKey)
      .is("read_at", null);
    if (error) throw error;
  },
});
