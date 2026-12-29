import type { Db } from "../../config/supabase.js";
import type { FriendshipRow } from "../../types/database.types.js";

/** One row per relationship, user_a_id sorted before user_b_id so (a,b) and
 *  (b,a) can't both exist. Callers pass the pair in any order. */
export const orderPair = (x: string, y: string): [string, string] =>
  x < y ? [x, y] : [y, x];

export interface FriendshipWithUsers extends FriendshipRow {
  user_a?: FriendProfileRow | null;
  user_b?: FriendProfileRow | null;
}

export interface FriendProfileRow {
  id: string;
  username: string;
  avatar_url: string | null;
  accent: string | null;
  bio: string;
  last_seen_at: string | null;
  /** Missing from the database functions' rows; see `hidingOnline`. */
  hide_online?: boolean;
  online_to_friends?: boolean;
}

const SELECT_WITH_USERS = `
    *,
    user_a:profiles!friendships_user_a_id_fkey(id, username, avatar_url, accent, bio, last_seen_at, hide_online, online_to_friends),
    user_b:profiles!friendships_user_b_id_fkey(id, username, avatar_url, accent, bio, last_seen_at, hide_online, online_to_friends)
`;

/** A row of the friend_activity view: one friend's log, flattened. */
export interface FriendActivityRow {
  log_id: number;
  user_id: string;
  game_id: number;
  status: string;
  played_status: string | null;
  rating: number | null;
  hours_played: number | null;
  updated_at: string;
  actor_username: string;
  actor_avatar_url: string | null;
  actor_accent: string | null;
  game_has_sexual_content: boolean;
  actor_last_seen_at: string | null;
  game_title: string;
  game_cover_url: string | null;
  system_slug: string | null;
}

export interface TasteMatchRow extends FriendProfileRow {
  shared: number;
  agreement: number;
}

export interface SharedPlayerRow extends FriendProfileRow {
  shared: number;
  game_ids: number[];
}

export interface PersonLikeYouRow extends FriendProfileRow {
  shared: number;
  agreement: number | null;
  game_ids: number[];
  art_game_id: number | null;
}

export interface ActiveMemberRow extends FriendProfileRow {
  xp: number;
  game_ids: number[];
}

export interface GameFanRow extends FriendProfileRow {
  rating: number;
}

export interface FriendsRepository {
  /** Strongest match first; friends left out. */
  tasteMatches(userId: string, limit: number): Promise<TasteMatchRow[]>;
  /** Highest rating first. */
  gameFans(gameId: number, limit: number): Promise<GameFanRow[]>;
  /** Most games in common first; friends and private profiles left out. */
  sharedPlayers(userId: string, limit: number): Promise<SharedPlayerRow[]>;
  /** Best match first, then most in common. Only those the caller could
   *  see and ask: open, unblocked, not asked yet, taking requests. */
  peopleLikeYou(userId: string, limit: number): Promise<PersonLikeYouRow[]>;
  /** Busiest this month first, under the same limits. */
  activeMembers(userId: string, limit: number): Promise<ActiveMemberRow[]>;
  listForUser(userId: string): Promise<FriendshipWithUsers[]>;
  /** Recent logs from everyone the viewer is friends with. */
  activityFor(
    viewerId: string,
    from: number,
    to: number,
    showSexualContent: boolean,
  ): Promise<{ rows: FriendActivityRow[]; total: number }>;
  find(x: string, y: string): Promise<FriendshipRow | null>;
  create(requesterId: string, targetId: string): Promise<FriendshipWithUsers>;
  accept(x: string, y: string): Promise<FriendshipWithUsers>;
  /** Kept rather than deleted, so it can't simply be sent again. */
  decline(x: string, y: string): Promise<void>;
  /** A declined request sent back the other way, by whoever declined it. */
  reopen(requesterId: string, targetId: string): Promise<FriendshipWithUsers>;
  remove(x: string, y: string): Promise<void>;
  hasMutualFriend(x: string, y: string): Promise<boolean>;
}

export const createFriendsRepository = (db: Db): FriendsRepository => ({
  async tasteMatches(userId, limit) {
    const { data, error } = await db.rpc("taste_matches", {
      p_user: userId,
      p_limit: limit,
    });
    if (error) throw error;
    return (data ?? []) as TasteMatchRow[];
  },

  async sharedPlayers(userId, limit) {
    const { data, error } = await db.rpc("shared_players", {
      p_user: userId,
      p_limit: limit,
    });
    if (error) throw error;
    return (data ?? []) as SharedPlayerRow[];
  },

  async peopleLikeYou(userId, limit) {
    const { data, error } = await db.rpc("people_like_you", {
      p_user: userId,
      p_limit: limit,
    });
    if (error) throw error;
    return (data ?? []) as PersonLikeYouRow[];
  },

  async activeMembers(userId, limit) {
    const { data, error } = await db.rpc("active_members", {
      p_user: userId,
      p_limit: limit,
    });
    if (error) throw error;
    return (data ?? []) as ActiveMemberRow[];
  },

  async gameFans(gameId, limit) {
    const { data, error } = await db.rpc("game_fans", {
      p_game: gameId,
      p_limit: limit,
    });
    if (error) throw error;
    return (data ?? []) as GameFanRow[];
  },

  async listForUser(userId) {
    const { data, error } = await db
      .from("friendships")
      .select(SELECT_WITH_USERS)
      .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as FriendshipWithUsers[];
  },

  async activityFor(viewerId, from, to, showSexualContent) {
    let builder = db
      .from("friend_activity")
      .select("*", { count: "exact" })
      .eq("viewer_id", viewerId);

    // A friend's choice to log it is not the viewer's choice to see it.
    if (!showSexualContent) {
      builder = builder.eq("game_has_sexual_content", false);
    }

    const { data, error, count } = await builder
      // log_id breaks ties, or deep pages repeat and skip rows.
      .order("updated_at", { ascending: false })
      .order("log_id", { ascending: false })
      .range(from, to);
    if (error) throw error;
    return { rows: (data ?? []) as FriendActivityRow[], total: count ?? 0 };
  },

  async find(x, y) {
    const [a, b] = orderPair(x, y);
    const { data, error } = await db
      .from("friendships")
      .select("*")
      .eq("user_a_id", a)
      .eq("user_b_id", b)
      .maybeSingle();
    if (error) throw error;
    return (data as FriendshipRow | null) ?? null;
  },

  async create(requesterId, targetId) {
    const [a, b] = orderPair(requesterId, targetId);
    const { data, error } = await db
      .from("friendships")
      .insert({
        user_a_id: a,
        user_b_id: b,
        status: "pending",
        requested_by: requesterId,
      })
      .select(SELECT_WITH_USERS)
      .single();
    if (error) throw error;
    return data as FriendshipWithUsers;
  },

  async accept(x, y) {
    const [a, b] = orderPair(x, y);
    const { data, error } = await db
      .from("friendships")
      .update({ status: "accepted" })
      .eq("user_a_id", a)
      .eq("user_b_id", b)
      .select(SELECT_WITH_USERS)
      .single();
    if (error) throw error;
    return data as FriendshipWithUsers;
  },

  async decline(x, y) {
    const [a, b] = orderPair(x, y);
    const { error } = await db
      .from("friendships")
      .update({ status: "declined" })
      .eq("user_a_id", a)
      .eq("user_b_id", b);
    if (error) throw error;
  },

  async reopen(requesterId, targetId) {
    const [a, b] = orderPair(requesterId, targetId);
    const { data, error } = await db
      .from("friendships")
      .update({ status: "pending", requested_by: requesterId })
      .eq("user_a_id", a)
      .eq("user_b_id", b)
      .select(SELECT_WITH_USERS)
      .single();
    if (error) throw error;
    return data as FriendshipWithUsers;
  },

  async hasMutualFriend(x, y) {
    const { data, error } = await db.rpc("have_mutual_friend", {
      p_a: x,
      p_b: y,
    });
    if (error) throw error;
    return data === true;
  },

  async remove(x, y) {
    const [a, b] = orderPair(x, y);
    const { error } = await db
      .from("friendships")
      .delete()
      .eq("user_a_id", a)
      .eq("user_b_id", b);
    if (error) throw error;
  },
});
