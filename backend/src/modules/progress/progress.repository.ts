import type { QuestSwap, SourceCounts, TaskFacts } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
import { allPages } from "../../lib/allPages.js";
import type { ProfileRow } from "../../types/database.types.js";

export interface BadgeRow {
  badge: string;
  metal: number;
  unlocked_at: string;
  seen_at: string | null;
}

export interface ShopItemRow {
  item: string;
  kind: string;
  price: number;
  price_step: number;
  max_owned: number;
}

export interface XpGainRow {
  id: number;
  source: string;
  xp: number;
}

export interface RuleRow {
  source: string;
  xp: number;
  daily_cap: number | null;
  active: boolean;
}

/** Why a purchase was refused, as buy_item and buy_background raise it. */
export type BuyRefusal =
  "unknown_item" | "max_owned" | "insufficient_tokens" | "owned";

export class BuyError extends Error {
  constructor(readonly reason: BuyRefusal) {
    super(reason);
  }
}

export interface OwnedBackgroundRow {
  game_id: number;
  url: string;
  title: string;
  cover_url: string | null;
}

/** What suits a member, as task_facts reads it. */
export interface TaskFactsRow extends Omit<TaskFacts, "newcomer"> {
  joinedAt: string;
  /** Periods that began before this keep the old tasks. */
  newFrom: string;
}

/** One member the daily job might nudge, as nudge_members reads them. */
export interface NudgeCandidate {
  userId: string;
  timezone: string;
  /** Mondays with something done, for the streak. */
  weeks: string[];
  shields: string[];
  spare: number;
  /** This week's and month's counts by source. */
  weekCounts: SourceCounts;
  monthCounts: SourceCounts;
  /** The tasks they were dealt, by period. */
  deals: Record<string, string[]>;
  /** Swaps made this week, under the week's key. */
  swaps: (QuestSwap & { period: string })[];
}

/** A game someone has played, as its share picture shows it. */
export interface MomentGameRow {
  title: string;
  cover: string | null;
  adult: boolean;
  playedStatus: string | null;
  rating: number | null;
  hours: number | null;
}

const ENDING_RANK: Record<string, number> = { mastered: 2, finished: 1 };

/** Of someone's logs of one game, on however many consoles, the one to
 *  show off: mastered over finished over the rest, then the latest. */
export const bestEnding = <
  T extends { played_status: string | null; updated_at: string },
>(
  logs: T[],
): T | null =>
  [...logs].sort(
    (a, b) =>
      (ENDING_RANK[b.played_status ?? ""] ?? 0) -
        (ENDING_RANK[a.played_status ?? ""] ?? 0) ||
      b.updated_at.localeCompare(a.updated_at),
  )[0] ?? null;

/** One place on the site's board, its bigints read into numbers. */
export interface SiteBoardRow {
  user_id: string;
  xp: number;
  rank: number;
  total: number;
}

export interface ProgressRepository {
  profile(userId: string): Promise<ProfileRow | null>;
  profilesByIds(ids: string[]): Promise<ProfileRow[]>;
  /** Every member's id after `after`, in order, `limit` at a time. */
  profileIds(after: string | null, limit: number): Promise<string[]>;
  metrics(userId: string): Promise<Record<string, number>>;
  /** Mondays, in the member's zone, of the weeks with something done. */
  weeks(userId: string): Promise<string[]>;
  shieldsUsed(userId: string): Promise<string[]>;
  /** Spends a bought shield on a missed week. False when the week was
   *  covered already, by another request perhaps, or there was none. */
  spendShield(userId: string, week: string): Promise<boolean>;
  badges(userId: string): Promise<BadgeRow[]>;
  unlockBadge(userId: string, badge: string, metal: number): Promise<void>;
  markBadgesSeen(
    userId: string,
    badges: { badge: string; metal: number }[],
  ): Promise<void>;
  awardXp(
    userId: string,
    source: string,
    key: string,
    xp?: number,
    data?: Record<string, unknown>,
  ): Promise<void>;
  awardTokens(
    userId: string,
    source: string,
    key: string,
    amount: number,
  ): Promise<void>;
  tokenKeys(userId: string, prefix: string): Promise<Set<string>>;
  /** Which of these keys the token ledger has already. */
  paidTokenKeys(userId: string, keys: string[]): Promise<Set<string>>;
  /** The XP already awarded under each of these keys that has been. */
  xpAwarded(userId: string, keys: string[]): Promise<Map<string, number>>;
  /** What was done between two instants, by the sources tasks count. */
  countTasks(
    userId: string,
    from: string,
    to: string,
  ): Promise<Record<string, number>>;
  unseenXp(userId: string, afterId: number): Promise<XpGainRow[]>;
  setSeenXp(userId: string, upToId: number): Promise<void>;
  setRevealed(userId: string): Promise<void>;
  items(userId: string): Promise<Record<string, number>>;
  shopItems(): Promise<ShopItemRow[]>;
  /** Throws BuyError when refused. */
  buy(userId: string, item: string): Promise<{ tokens: number; owned: number }>;
  /** True the first time only: the free picture for reaching the level. */
  grantBackgroundCredit(userId: string): Promise<boolean>;
  /** Throws BuyError when refused. */
  buyBackground(
    userId: string,
    gameId: number,
    url: string,
  ): Promise<{ tokens: number; cost: number }>;
  /** Oldest first. */
  ownedBackgrounds(userId: string): Promise<OwnedBackgroundRow[]>;
  /** Games on a member's favourites shelf. */
  favouriteCount(userId: string): Promise<number>;
  /** Their best played log of a game (see bestEnding), with the game;
   *  null if none. */
  playedGame(userId: string, gameId: number): Promise<MomentGameRow | null>;
  /** Covers of the games they logged last, newest first, none adult. */
  recentCovers(userId: string, limit: number): Promise<string[]>;
  /** How many of one item each member holds; none held is left out. */
  holdings(userIds: string[], item: string): Promise<Map<string, number>>;
  /** Throws BuyError when refused. */
  gift(
    giverId: string,
    recipientId: string,
    item: string,
  ): Promise<{ tokens: number; cost: number }>;
  taskFacts(userId: string): Promise<TaskFactsRow>;
  /** The tasks dealt for a period, or null before any are. */
  taskDeal(userId: string, period: string): Promise<string[] | null>;
  /** Keeps a deal and gives back what's kept, which is another request's if
   *  it got there first. */
  keepDeal(userId: string, period: string, quests: string[]): Promise<string[]>;
  /** The swaps made in a period. */
  swaps(userId: string, period: string): Promise<QuestSwap[]>;
  /** False when the period has had its swap already. */
  recordSwap(
    userId: string,
    period: string,
    slot: number,
    quest: string,
  ): Promise<boolean>;
  /** Members seen since `since`, with what the nudges are decided from. */
  nudgeMembers(since: string, now: string): Promise<NudgeCandidate[]>;
  rules(): Promise<RuleRow[]>;
  xpSince(userIds: string[], since: string): Promise<Map<string, number>>;
  /** Public profiles by XP since a moment (or ever, with null), the viewer
   *  among them: the top `top`, then the viewer with `around` either side. */
  siteBoard(
    since: string | null,
    viewerId: string | null,
    top: number,
    around: number,
  ): Promise<SiteBoardRow[]>;
  holders(): Promise<{ badge: string; metal: number; holders: number }[]>;
  memberCount(): Promise<number>;
  updateProfile(userId: string, patch: Partial<ProfileRow>): Promise<void>;
}

export const createProgressRepository = (db: Db): ProgressRepository => {
  const rpc = async <T>(fn: string, args: Record<string, unknown>) => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw error;
    return data as T;
  };

  return {
    async profile(userId) {
      const { data, error } = await db
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return (data as ProfileRow | null) ?? null;
    },

    async profilesByIds(ids) {
      if (ids.length === 0) return [];
      const { data, error } = await db
        .from("profiles")
        .select("*")
        .in("id", ids);
      if (error) throw error;
      return (data ?? []) as ProfileRow[];
    },

    async profileIds(after, limit) {
      let query = db.from("profiles").select("id").order("id").limit(limit);
      if (after) query = query.gt("id", after);
      const { data, error } = await query;
      if (error) throw error;
      return ((data ?? []) as { id: string }[]).map((r) => r.id);
    },

    metrics: (userId) =>
      rpc<Record<string, number>>("player_metrics", { p_user: userId }),

    async weeks(userId) {
      const rows = await rpc<{ week: string }[]>("player_weeks", {
        p_user: userId,
      });
      return (rows ?? []).map((r) => r.week);
    },

    async shieldsUsed(userId) {
      const { data, error } = await db
        .from("streak_shields_used")
        .select("week")
        .eq("user_id", userId);
      if (error) throw error;
      return ((data ?? []) as { week: string }[]).map((r) => r.week);
    },

    spendShield: (userId, week) =>
      rpc<boolean>("spend_streak_shield", { p_user: userId, p_week: week }),

    async badges(userId) {
      const { data, error } = await db
        .from("user_badges")
        .select("badge, metal, unlocked_at, seen_at")
        .eq("user_id", userId);
      if (error) throw error;
      return (data ?? []) as BadgeRow[];
    },

    async unlockBadge(userId, badge, metal) {
      const { error } = await db
        .from("user_badges")
        .upsert(
          { user_id: userId, badge, metal },
          { onConflict: "user_id,badge,metal", ignoreDuplicates: true },
        );
      if (error) throw error;
    },

    async markBadgesSeen(userId, badges) {
      for (const { badge, metal } of badges) {
        const { error } = await db
          .from("user_badges")
          .update({ seen_at: new Date().toISOString() })
          .eq("user_id", userId)
          .eq("badge", badge)
          .eq("metal", metal)
          .is("seen_at", null);
        if (error) throw error;
      }
    },

    async awardXp(userId, source, key, xp, data) {
      await rpc("award_xp", {
        p_user: userId,
        p_source: source,
        p_key: key,
        p_data: data ?? {},
        p_xp: xp ?? null,
      });
    },

    async awardTokens(userId, source, key, amount) {
      await rpc("award_tokens", {
        p_user: userId,
        p_source: source,
        p_key: key,
        p_amount: amount,
      });
    },

    async tokenKeys(userId, prefix) {
      const { data, error } = await db
        .from("token_events")
        .select("key")
        .eq("user_id", userId)
        .like("key", `${prefix}%`);
      if (error) throw error;
      return new Set(((data ?? []) as { key: string }[]).map((r) => r.key));
    },

    async paidTokenKeys(userId, keys) {
      if (keys.length === 0) return new Set();
      const { data, error } = await db
        .from("token_events")
        .select("key")
        .eq("user_id", userId)
        .in("key", keys);
      if (error) throw error;
      return new Set(((data ?? []) as { key: string }[]).map((r) => r.key));
    },

    async xpAwarded(userId, keys) {
      if (keys.length === 0) return new Map();
      const { data, error } = await db
        .from("xp_events")
        .select("key, xp")
        .eq("user_id", userId)
        .in("key", keys);
      if (error) throw error;
      return new Map(
        ((data ?? []) as { key: string; xp: number }[]).map((r) => [
          r.key,
          r.xp,
        ]),
      );
    },

    countTasks: (userId, from, to) =>
      rpc<Record<string, number>>("count_task_sources", {
        p_user: userId,
        p_from: from,
        p_to: to,
      }),

    async unseenXp(userId, afterId) {
      return allPages(async (first, last) => {
        const { data, error } = await db
          .from("xp_events")
          .select("id, source, xp")
          .eq("user_id", userId)
          .gt("id", afterId)
          .gt("xp", 0)
          .order("id")
          .range(first, last);
        if (error) throw error;
        return (data ?? []) as XpGainRow[];
      });
    },

    async setSeenXp(userId, upToId) {
      const { error } = await db
        .from("profiles")
        .update({ xp_seen_event_id: upToId })
        .eq("id", userId)
        .lt("xp_seen_event_id", upToId);
      if (error) throw error;
    },

    async setRevealed(userId) {
      const { error } = await db
        .from("profiles")
        .update({ revealed_at: new Date().toISOString() })
        .eq("id", userId)
        .is("revealed_at", null);
      if (error) throw error;
    },

    async items(userId) {
      const { data, error } = await db
        .from("user_items")
        .select("item, quantity")
        .eq("user_id", userId);
      if (error) throw error;
      return Object.fromEntries(
        ((data ?? []) as { item: string; quantity: number }[]).map((r) => [
          r.item,
          r.quantity,
        ]),
      );
    },

    async shopItems() {
      const { data, error } = await db
        .from("shop_items")
        .select("item, kind, price, price_step, max_owned")
        .eq("active", true);
      if (error) throw error;
      return (data ?? []) as ShopItemRow[];
    },

    async buy(userId, item) {
      const { data, error } = await db.rpc("buy_item", {
        p_user: userId,
        p_item: item,
      });
      if (error) {
        const reason = (
          ["unknown_item", "max_owned", "insufficient_tokens"] as const
        ).find((r) => error.message.includes(r));
        if (reason) throw new BuyError(reason);
        throw error;
      }
      return data as { tokens: number; owned: number };
    },

    grantBackgroundCredit: (userId) =>
      rpc<boolean>("grant_background_credit", { p_user: userId }),

    async buyBackground(userId, gameId, url) {
      const { data, error } = await db.rpc("buy_background", {
        p_user: userId,
        p_game: gameId,
        p_url: url,
      });
      if (error) {
        const reason = (["owned", "insufficient_tokens"] as const).find((r) =>
          error.message.includes(r),
        );
        if (reason) throw new BuyError(reason);
        throw error;
      }
      return data as { tokens: number; cost: number };
    },

    async favouriteCount(userId) {
      const { count, error } = await db
        .from("favourite_games")
        .select("game_id", { count: "exact", head: true })
        .eq("user_id", userId);
      if (error) throw error;
      return count ?? 0;
    },

    async playedGame(userId, gameId) {
      const { data, error } = await db
        .from("game_logs")
        .select(
          "played_status, rating, hours_played, updated_at, games!inner(title, box_art_url, cover_url, has_sexual_content)",
        )
        .eq("user_id", userId)
        .eq("game_id", gameId)
        .eq("status", "played");
      if (error) throw error;
      const rows = data as unknown as {
        played_status: string | null;
        rating: number | null;
        hours_played: number | null;
        updated_at: string;
        games: {
          title: string;
          box_art_url: string | null;
          cover_url: string | null;
          has_sexual_content: boolean;
        };
      }[];
      const row = bestEnding(rows);
      if (!row) return null;
      return {
        title: row.games.title,
        cover: row.games.box_art_url ?? row.games.cover_url,
        adult: row.games.has_sexual_content,
        playedStatus: row.played_status,
        rating: row.rating,
        hours: row.hours_played,
      };
    },

    async recentCovers(userId, limit) {
      const { data, error } = await db
        .from("game_logs")
        .select("games!inner(box_art_url, cover_url)")
        .eq("user_id", userId)
        .eq("games.has_sexual_content", false)
        .order("created_at", { ascending: false })
        .limit(limit * 2);
      if (error) throw error;
      const covers = (
        data as unknown as {
          games: { box_art_url: string | null; cover_url: string | null };
        }[]
      ).flatMap(({ games }) => games.box_art_url ?? games.cover_url ?? []);
      // Two logs of one game, on two consoles, are one cover.
      return [...new Set(covers)].slice(0, limit);
    },

    async holdings(userIds, item) {
      if (userIds.length === 0) return new Map();
      const { data, error } = await db
        .from("user_items")
        .select("user_id, quantity")
        .eq("item", item)
        .in("user_id", userIds);
      if (error) throw error;
      return new Map(
        ((data ?? []) as { user_id: string; quantity: number }[]).map((r) => [
          r.user_id,
          r.quantity,
        ]),
      );
    },

    async gift(giverId, recipientId, item) {
      const { data, error } = await db.rpc("gift_item", {
        p_giver: giverId,
        p_recipient: recipientId,
        p_item: item,
      });
      if (error) {
        const reason = (
          ["unknown_item", "max_owned", "insufficient_tokens"] as const
        ).find((r) => error.message.includes(r));
        if (reason) throw new BuyError(reason);
        throw error;
      }
      return data as { tokens: number; cost: number };
    },

    async ownedBackgrounds(userId) {
      const { data, error } = await db
        .from("user_backgrounds")
        .select("game_id, url, games(title, cover_url, box_art_url)")
        .eq("user_id", userId)
        .order("acquired_at");
      if (error) throw error;
      return (
        (data ?? []) as unknown as {
          game_id: number;
          url: string;
          games: {
            title: string;
            cover_url: string | null;
            box_art_url: string | null;
          } | null;
        }[]
      ).map((r) => ({
        game_id: Number(r.game_id),
        url: r.url,
        title: r.games?.title ?? "",
        cover_url: r.games?.box_art_url ?? r.games?.cover_url ?? null,
      }));
    },

    async taskFacts(userId) {
      const [row] = await rpc<
        {
          unrated: number;
          rated: number;
          unsaid: number;
          playing: number;
          mastered: boolean;
          shared: boolean;
          friends: number;
          joined_at: string;
          new_from: string;
        }[]
      >("task_facts", { p_user: userId });
      const { joined_at, new_from, ...counts } = row!;
      return { ...counts, joinedAt: joined_at, newFrom: new_from };
    },

    async taskDeal(userId, period) {
      const { data, error } = await db
        .from("task_deals")
        .select("quests")
        .eq("user_id", userId)
        .eq("period", period)
        .maybeSingle();
      if (error) throw error;
      return (data as { quests: string[] } | null)?.quests ?? null;
    },

    async keepDeal(userId, period, quests) {
      const { error } = await db
        .from("task_deals")
        .upsert(
          { user_id: userId, period, quests },
          { onConflict: "user_id,period", ignoreDuplicates: true },
        );
      if (error) throw error;
      return (await this.taskDeal(userId, period)) ?? quests;
    },

    async swaps(userId, period) {
      const { data, error } = await db
        .from("task_swaps")
        .select("slot, quest")
        .eq("user_id", userId)
        .eq("period", period);
      if (error) throw error;
      return (data ?? []) as QuestSwap[];
    },

    async recordSwap(userId, period, slot, quest) {
      const { error } = await db
        .from("task_swaps")
        .insert({ user_id: userId, period, slot, quest });
      if (!error) return true;
      // The week's key is the primary key: a second swap collides.
      if (error.code === "23505") return false;
      throw error;
    },

    async nudgeMembers(since, now) {
      type CandidateRow = {
        user_id: string;
        timezone: string;
        weeks: string[] | null;
        shields: string[] | null;
        spare: number;
        week_counts: SourceCounts;
        month_counts: SourceCounts;
        deals: Record<string, string[]>;
        swaps: (QuestSwap & { period: string })[];
      };
      // Every member, not the first thousand: a response stops at 1000 rows.
      const rows = await allPages(async (from, to) => {
        const { data, error } = await db
          .rpc("nudge_members", { p_since: since, p_now: now })
          .order("user_id")
          .range(from, to);
        if (error) throw error;
        return (data ?? []) as CandidateRow[];
      });
      return rows.map((r) => ({
        userId: r.user_id,
        timezone: r.timezone,
        weeks: r.weeks ?? [],
        shields: r.shields ?? [],
        spare: Number(r.spare),
        weekCounts: r.week_counts ?? {},
        monthCounts: r.month_counts ?? {},
        deals: r.deals ?? {},
        swaps: r.swaps ?? [],
      }));
    },

    async rules() {
      const { data, error } = await db
        .from("xp_rules")
        .select("source, xp, daily_cap, active")
        .order("xp", { ascending: false });
      if (error) throw error;
      return (data ?? []) as RuleRow[];
    },

    async xpSince(userIds, since) {
      const rows = await rpc<{ user_id: string; xp: number }[]>("xp_since", {
        p_users: userIds,
        p_since: since,
      });
      return new Map((rows ?? []).map((r) => [r.user_id, Number(r.xp)]));
    },

    async siteBoard(since, viewerId, top, around) {
      const rows = await rpc<SiteBoardRow[]>("site_leaderboard", {
        p_since: since,
        p_viewer: viewerId,
        p_top: top,
        p_around: around,
      });
      return (rows ?? []).map((r) => ({
        user_id: r.user_id,
        xp: Number(r.xp),
        rank: Number(r.rank),
        total: Number(r.total),
      }));
    },

    async holders() {
      const rows = await rpc<
        { badge: string; metal: number; holders: number }[]
      >("badge_holders", {});
      return (rows ?? []).map((r) => ({ ...r, holders: Number(r.holders) }));
    },

    async memberCount() {
      const { count, error } = await db
        .from("profiles")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      return count ?? 0;
    },

    async updateProfile(userId, patch) {
      const { error } = await db
        .from("profiles")
        .update(patch)
        .eq("id", userId);
      if (error) throw error;
    },
  };
};
