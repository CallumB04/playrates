import type { Db } from "../../config/supabase.js";
import { toExportedPushDevice } from "./profiles.mapper.js";

/** Every row PlayRates keeps that belongs to one person, by table. Raw
 *  rows rather than the API's shapes: the point is that nothing is left out,
 *  not that it reads nicely. */
export interface AccountData {
  profile: Record<string, unknown> | null;
  gameLogs: unknown[];
  reviews: unknown[];
  reviewVotes: unknown[];
  friendships: unknown[];
  blocks: unknown[];
  threadFollows: unknown[];
  notifications: unknown[];
  communityThreads: unknown[];
  communityMessages: unknown[];
  communityVotes: unknown[];
  activeDays: unknown[];
  /** What the activity log has them doing. */
  activity: unknown[];
  reportsFiled: unknown[];
  feedback: unknown[];
  feedbackAsks: unknown[];
  welcomeSteps: unknown[];
  /** What brought them here, and how far they got. */
  onboarding: unknown[];
  /** The small offers made to them, and about which games. */
  followUps: unknown[];
  gameRequests: unknown[];
  favouriteGames: unknown[];
  wishlistOrder: unknown[];
  gameLists: unknown[];
  gameListItems: unknown[];
  gameListVotes: unknown[];
  gaming25: unknown[];
  gaming25Picks: unknown[];
  gaming25Loves: unknown[];
  gaming25Plays: unknown[];
  gaming25Asks: unknown[];
  wrappedShares: unknown[];
  awardPicks: unknown[];
  showcaseHype: unknown[];
  xpEvents: unknown[];
  tokenEvents: unknown[];
  dailyChests: unknown[];
  badges: unknown[];
  items: unknown[];
  backgrounds: unknown[];
  streakShieldsUsed: unknown[];
  taskDeals: unknown[];
  taskSwaps: unknown[];
  pushDevices: ReturnType<typeof toExportedPushDevice>[];
  emailsSent: unknown[];
  emailDeliveries: unknown[];
}

export interface AccountExportRepository {
  collect(userId: string): Promise<AccountData>;
}

// PostgREST stops at 1000 rows a request; a long-time user can pass that.
const PAGE = 1000;

/** The little of the query builder this needs. Its own generics are keyed to
 *  a schema this codebase does not generate. */
interface Query {
  eq(column: string, value: string): Query;
  or(filters: string): Query;
  order(column: string): Query;
  range(
    from: number,
    to: number,
  ): PromiseLike<{ data: unknown[] | null; error: unknown }>;
}

export const createAccountExportRepository = (
  db: Db,
): AccountExportRepository => {
  /** Pages need a stable order, or a row can land on two of them or none. */
  const everything = async (
    table: string,
    orderBy: string | string[],
    filter: (q: Query) => Query,
    columns = "*",
  ): Promise<unknown[]> => {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const query = [orderBy]
        .flat()
        .reduce(
          (q, column) => q.order(column),
          filter(db.from(table).select(columns) as unknown as Query),
        );
      const { data, error } = await query.range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE) return rows;
    }
  };

  return {
    async collect(userId) {
      const own = (column: string) => (q: Query) => q.eq(column, userId);

      const [
        profiles,
        gameLogs,
        reviews,
        reviewVotes,
        friendships,
        blocks,
        threadFollows,
        notifications,
        communityThreads,
        communityMessages,
        communityVotes,
        activeDays,
        activity,
        reportsFiled,
        feedback,
        feedbackAsks,
        welcomeSteps,
        onboarding,
        followUps,
        gameRequests,
        favouriteGames,
        wishlistOrder,
        gameLists,
        gameListVotes,
        gaming25,
        gaming25Picks,
        gaming25Loves,
        gaming25Plays,
        gaming25Asks,
        wrappedShares,
        awardPicks,
        showcaseHype,
        giveawayExclusions,
        giveawayWins,
        xpEvents,
        tokenEvents,
        dailyChests,
        badges,
        items,
        backgrounds,
        streakShieldsUsed,
        taskDeals,
        taskSwaps,
        pushDevices,
        emailsSent,
        emailDeliveries,
      ] = await Promise.all([
        everything("profiles", "id", own("id")),
        everything("game_logs", "id", own("user_id")),
        everything("reviews", "id", own("user_id")),
        everything("review_votes", "review_id", own("user_id")),
        everything("friendships", "created_at", (q) =>
          q.or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`),
        ),
        // Who they blocked; who blocked them is someone else's.
        everything("blocks", "created_at", own("blocker_id")),
        everything("thread_follows", "created_at", own("user_id")),
        everything("notifications", "id", own("user_id")),
        everything("community_threads", "id", own("author_id")),
        everything("community_messages", "id", own("author_id")),
        everything("community_message_votes", "message_id", own("user_id")),
        everything("user_active_days", "day", own("user_id")),
        // Theirs by who did it: what others did to them is others'.
        everything("activity_events", "id", own("actor_id")),
        everything("content_reports", "id", own("reporter_id")),
        everything("feedback", "id", own("user_id")),
        everything("feedback_asks", "asked_at", own("user_id")),
        everything("welcome_events", "id", own("user_id")),
        everything("onboardings", "user_id", own("user_id")),
        everything("follow_ups", "made_at", own("user_id")),
        everything("game_requests", "id", own("user_id")),
        everything("favourite_games", "position", own("user_id")),
        everything("wishlist_ranks", "position", own("user_id")),
        everything("game_lists", "id", own("user_id")),
        everything("game_list_votes", "list_id", own("user_id")),
        everything("gaming_25s", "user_id", own("user_id")),
        everything("gaming_25_picks", "category", own("user_id")),
        everything("gaming_25_loves", "owner_id", own("user_id")),
        everything("gaming_25_plays", "game_id", own("user_id")),
        everything("gaming_25_asks", "asked_at", own("user_id")),
        everything("wrapped_shares", "year", own("user_id")),
        everything("award_picks", "category_id", own("user_id")),
        everything("showcase_hype", "reveal_id", own("user_id")),
        everything("giveaway_exclusions", "event_id", own("user_id")),
        everything("giveaway_winners", "id", own("user_id")),
        everything("xp_events", "id", own("user_id")),
        everything("token_events", "id", own("user_id")),
        everything("daily_chests", "day", own("user_id")),
        everything("user_badges", "unlocked_at", own("user_id")),
        everything("user_items", "item", own("user_id")),
        everything("user_backgrounds", "url", own("user_id")),
        everything("streak_shields_used", "week", own("user_id")),
        everything("task_deals", "period", own("user_id")),
        everything("task_swaps", "period", own("user_id")),
        everything(
          "push_subscriptions",
          "id",
          own("user_id"),
          "endpoint, user_agent, created_at",
        ),
        everything("email_log", "id", own("user_id")),
        everything(
          "email_messages",
          "id",
          own("user_id"),
          "to_address, kind, subject, status, detail, sent_at, updated_at",
        ),
      ]);
      // A list's games carry no owner of their own; they're found by list.
      const listIds = (gameLists as { id: number }[]).map((l) => l.id);
      const gameListItems =
        listIds.length > 0
          ? await everything("game_list_items", ["list_id", "game_id"], (q) =>
              q.or(`list_id.in.(${listIds.join(",")})`),
            )
          : [];

      return {
        profile: (profiles[0] as Record<string, unknown> | undefined) ?? null,
        gameLogs,
        reviews,
        reviewVotes,
        friendships,
        blocks,
        threadFollows,
        notifications,
        communityThreads,
        communityMessages,
        communityVotes,
        activeDays,
        activity,
        reportsFiled,
        feedback,
        feedbackAsks,
        welcomeSteps,
        onboarding,
        followUps,
        gameRequests,
        favouriteGames,
        wishlistOrder,
        gameLists,
        gameListItems,
        gameListVotes,
        gaming25,
        gaming25Picks,
        gaming25Loves,
        gaming25Plays,
        gaming25Asks,
        wrappedShares,
        awardPicks,
        showcaseHype,
        giveawayExclusions,
        giveawayWins,
        xpEvents,
        tokenEvents,
        dailyChests,
        badges,
        items,
        backgrounds,
        streakShieldsUsed,
        taskDeals,
        taskSwaps,
        pushDevices: (
          pushDevices as Parameters<typeof toExportedPushDevice>[0][]
        ).map(toExportedPushDevice),
        emailsSent,
        emailDeliveries,
      };
    },
  };
};
