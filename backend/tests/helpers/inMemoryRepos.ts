import type { TaskFactsRow } from "../../src/modules/progress/progress.repository.js";
import type { ExternalGame } from "../../src/providers/games/GamesProvider.js";
import { createMemoryReactionRepo } from "./inMemoryReactions.js";
import { matchTier } from "../../src/lib/gameMatch.js";

/** The rules public.search_games and the library's filter both apply. */
const tierOf = (g: { title: string; alt_names: string[] }, term: string) =>
  matchTier({ title: g.title, altNames: g.alt_names }, term);
import { AppError } from "../../src/lib/AppError.js";
import {
  logRank,
  type GameStatus,
  type PatchNoteDraft,
  type PlayedStatus,
  type WelcomeEvent,
  type Onboarding,
  type OnboardingGameKind,
} from "@playrates/shared";
import type { Repositories } from "../../src/repositories.js";
import { foldTitle } from "../../src/modules/gameRequests/gameRequests.repository.js";
import type { AuthAdmin } from "../../src/config/authAdmin.js";
import type { EventImageStore } from "../../src/config/eventImageStore.js";
import type { AvatarStore } from "../../src/config/avatarStore.js";
import {
  storedImageOwner,
  type CommunityImageStore,
} from "../../src/config/communityImageStore.js";
import type {
  ActivityEventRow,
  AnnouncementRow,
  GameEventRow,
  IgdbUsageDayRow,
  ServerErrorRow,
  ClientErrorRow,
  ContentReportRow,
  FeedbackAskRow,
  FirstStepsRow,
  GameNewsRow,
  FollowUpRow,
  FeedbackRow,
  GameRequestRow,
  CommunityMessageRow,
  CommunityThreadRow,
  FriendshipRow,
  BlockRow,
  GameLogRow,
  GameRow,
  GenreRow,
  NotificationRow,
  PlatformRow,
  PlatformSystemRow,
  ProfileRow,
  ReviewRow,
} from "../../src/types/database.types.js";
import type { GameRowWithPlatforms } from "../../src/modules/games/games.mapper.js";
import type { GameLogRowWithGame } from "../../src/modules/game-logs/gameLogs.mapper.js";
import type {
  FriendshipWithUsers,
  FriendProfileRow,
} from "../../src/modules/friends/friends.repository.js";
import { orderPair } from "../../src/modules/friends/friends.repository.js";
import { toExportedPushDevice } from "../../src/modules/profiles/profiles.mapper.js";
import type { ReviewRowJoined } from "../../src/modules/reviews/reviews.repository.js";
import type { NotificationRowWithActor } from "../../src/modules/notifications/notifications.repository.js";
import { createInMemoryCommunity } from "./inMemoryCommunity.js";
import { createInMemoryEmailRepo } from "./inMemoryEmail.js";
import type {
  EmailLogRow,
  EmailMessageRow,
} from "../../src/types/database.types.js";

/** One row of email_sends. */
export interface EmailSendRecord {
  id: number;
  kind: string;
  status: "sent" | "capped" | "failed";
  recipients: number;
  transactional: boolean;
  error: string | null;
  sent_at: string;
}
import {
  createInMemoryProgress,
  type TokenEventState,
  type XpEventState,
} from "./inMemoryProgress.js";
import {
  createInMemoryGaming25,
  type Gaming25Love,
  type Gaming25PickState,
  type Gaming25Row,
} from "./inMemoryGaming25.js";
import { createInMemoryWrapped } from "./inMemoryWrapped.js";
import {
  createInMemoryLists,
  type ListItem,
  type ListRow,
} from "./inMemoryLists.js";
import {
  createInMemoryAdmin,
  createInMemoryGameEvents,
} from "./inMemoryAdmin.js";
import {
  createInMemoryAwards,
  createInMemoryEvents,
  createInMemoryGiveaway,
  type GiveawayState,
  createInMemoryShowcase,
  type AwardPickState,
} from "./inMemoryEvents.js";
import type { RevealRow } from "../../src/modules/events/showcase/showcase.repository.js";
import type { EventRow } from "../../src/modules/events/events.repository.js";
import type {
  AwardCategoryRow,
  AwardNomineeRow,
  AwardShowRow,
} from "../../src/modules/events/awards/awards.repository.js";

/**
 * Behaviour-equivalent in-memory repositories.
 *
 * Faking at this layer rather than mocking the Supabase client is deliberate:
 * mocking `.from().select().eq()` chains asserts on query-builder calls rather
 * than on behaviour, and breaks whenever a query is rewritten. These survive
 * query rewrites because they implement the same contract.
 */

/** Mirrors exceptRequestsFrom in the notifications repository. */
const keptRequest = (
  n: { kind: string; actor_id: string | null },
  keepRequestsFrom: string[],
) =>
  n.kind === "friend_request" &&
  n.actor_id !== null &&
  keepRequestsFrom.includes(n.actor_id);
export interface SeedData {
  profiles?: ProfileRow[];
  games?: GameRow[];
  gamePlatforms?: { game_id: number; platform_slug: string }[];
  wrappedShares?: { user_id: string; year: number }[];
  gameSystems?: { game_id: number; system_slug: string }[];
  gameGenres?: { game_id: number; genre_slug: string }[];
  gameLogs?: GameLogRow[];
  reviews?: ReviewRow[];
  friendships?: FriendshipRow[];
  blocks?: BlockRow[];
  threadFollows?: { user_id: string; thread_id: number; following: boolean }[];
  notifications?: NotificationRow[];
  platforms?: PlatformRow[];
  platformSystems?: PlatformSystemRow[];
  genres?: GenreRow[];
  communityThreads?: CommunityThreadRow[];
  communityMessages?: CommunityMessageRow[];
  communityVotes?: { message_id: number; user_id: string }[];
  activityEvents?: ActivityEventRow[];
  gameEvents?: GameEventRow[];
  igdbUsage?: IgdbUsageDayRow[];
  serverErrors?: ServerErrorRow[];
  clientErrors?: ClientErrorRow[];
  contentReports?: ContentReportRow[];
  gameRequests?: GameRequestRow[];
  favouriteGames?: { user_id: string; game_id: number; position: number }[];
  wishlistRanks?: { user_id: string; game_id: number; position: number }[];
  gameLists?: ListRow[];
  gameListItems?: ListItem[];
  gameListVotes?: { list_id: number; user_id: string }[];
  gaming25s?: Gaming25Row[];
  gaming25Picks?: Gaming25PickState[];
  gaming25Loves?: Gaming25Love[];
  xpEvents?: XpEventState[];
  databaseBytes?: number;
  databaseSizes?: { day: string; bytes: number }[];
  events?: EventRow[];
  awardShows?: AwardShowRow[];
  awardCategories?: AwardCategoryRow[];
  awardNominees?: AwardNomineeRow[];
  awardPicks?: AwardPickState[];
  showcaseEvents?: number[];
  showcaseReveals?: RevealRow[];
  showcaseHype?: { user_id: string; reveal_id: number }[];
  giveaway?: Partial<GiveawayState>;
  /** Admin settings, by key: a published Wrapped, say. */
  settings?: Record<string, unknown>;
}

export interface InMemoryState {
  profiles: ProfileRow[];
  games: GameRow[];
  gamePlatforms: { game_id: number; platform_slug: string }[];
  gameSystems: { game_id: number; system_slug: string }[];
  gameGenres: { game_id: number; genre_slug: string }[];
  gameLogs: GameLogRow[];
  reviews: ReviewRow[];
  reviewVotes: { review_id: number; user_id: string; reaction?: string }[];
  friendships: FriendshipRow[];
  blocks: BlockRow[];
  threadFollows: { user_id: string; thread_id: number; following: boolean }[];
  notifications: NotificationRow[];
  /** When each member last opened the bell (profiles.notifications_seen_at). */
  notificationsSeenAt: Map<string, string>;
  platforms: PlatformRow[];
  platformSystems: PlatformSystemRow[];
  genres: GenreRow[];
  /** Stored profile pictures, by user id. */
  avatars: Map<string, Buffer>;
  communityThreads: CommunityThreadRow[];
  communityMessages: CommunityMessageRow[];
  communityVotes: {
    message_id: number;
    user_id: string;
    reaction?: string;
  }[];
  /** Pictures uploaded to messages, by URL. */
  communityImages: Map<string, { bytes: Buffer; createdAt: string }>;
  eventImages: Map<number, Buffer>;
  pushSubscriptions: {
    userId: string;
    endpoint: string;
    p256dh: string;
    auth: string;
    userAgent: string | null;
    createdAt: string;
  }[];
  /** Written by triggers in Postgres; seeded directly here. */
  activityEvents: ActivityEventRow[];
  gameEvents: GameEventRow[];
  igdbUsage: IgdbUsageDayRow[];
  serverErrors: ServerErrorRow[];
  clientErrors: ClientErrorRow[];
  announcements: AnnouncementRow[];
  contentReports: ContentReportRow[];
  feedback: FeedbackRow[];
  feedbackAsks: FeedbackAskRow[];
  wrappedShares: { user_id: string; year: number }[];
  welcomeEvents: {
    user_id: string;
    step: string;
    action: string;
    detail?: string;
  }[];
  onboardings: ({ user_id: string } & Onboarding)[];
  /** The games prepared for each step, best first. */
  onboardingGames: {
    list: string;
    genre?: string;
    gameId: number;
    kind: OnboardingGameKind;
  }[];
  patchNoteDrafts: PatchNoteDraft[];
  followUps: FollowUpRow[];
  /** The friend the database would say has reviewed any game asked about. */
  friendWithReview: { id: string; username: string; reviewId: number } | null;
  /** Who is waiting for a game out today. */
  gameNews: GameNewsRow[];
  /** Who the database would say is on their second day, with company. */
  /** Who the database would say has room for a nudge in their first two
   *  weeks. */
  firstSteps: FirstStepsRow[];
  /** Who the database would say has used the site enough to ask. */
  feedbackReady: string[];
  gameRequests: GameRequestRow[];
  favouriteGames: { user_id: string; game_id: number; position: number }[];
  wishlistRanks: { user_id: string; game_id: number; position: number }[];
  gameLists: ListRow[];
  gameListItems: ListItem[];
  gameListVotes: { list_id: number; user_id: string; reaction?: string }[];
  gaming25s: Gaming25Row[];
  gaming25Picks: Gaming25PickState[];
  gaming25Loves: Gaming25Love[];
  gaming25Plays: { user_id: string; game_id: number }[];
  databaseBytes: number;
  databaseSizes: { day: string; bytes: number }[];
  /** When each game was last read from IGDB, by its IGDB id. */
  gameRechecks: Map<number, string>;
  events: EventRow[];
  awardShows: AwardShowRow[];
  awardCategories: AwardCategoryRow[];
  awardNominees: AwardNomineeRow[];
  awardPicks: AwardPickState[];
  showcaseEvents: number[];
  showcaseReveals: RevealRow[];
  showcaseHype: { user_id: string; reveal_id: number }[];
  giveaway: GiveawayState;
  settings: Map<string, unknown>;
  xpEvents: XpEventState[];
  tokenEvents: TokenEventState[];
  dailyChests: { user_id: string; day: string; step: number; tokens: number }[];
  userBadges: {
    user_id: string;
    badge: string;
    metal: number;
    unlocked_at: string;
    seen_at: string | null;
  }[];
  userItems: { user_id: string; item: string; quantity: number }[];
  shieldsUsed: { user_id: string; week: string }[];
  taskDeals: { user_id: string; period: string; quests: string[] }[];
  /** What suits a member, over a member with nothing. */
  taskFacts: Map<string, Partial<TaskFactsRow>>;
  taskSwaps: { user_id: string; period: string; slot: number; quest: string }[];
  userBackgrounds: {
    user_id: string;
    game_id: number;
    url: string;
    price: number;
  }[];
  /** What player_metrics would count, per member, set by a test. */
  progressMetrics: Map<string, Record<string, number>>;
  emailLog: EmailLogRow[];
  emailSends: EmailSendRecord[];
  emailMessages: EmailMessageRow[];
  /** Members whose address isn't confirmed, so is never emailed. */
  unconfirmed: Set<string>;
}

/** ending_rank in game_log_rollups; played with no ending is 0. */
const ENDING_RANK: Record<string, number> = {
  mastered: 4,
  finished: 3,
  shelved: 2,
  retired: 1,
};

const now = () => new Date("2026-01-01T00:00:00.000Z").toISOString();

/** What the game_logs_wishlist_ranks trigger does in Postgres: a game newly
 *  wished for takes the bottom place, and loses it with its last wish. */
const syncWishlistRank = (
  state: InMemoryState,
  userId: string,
  gameId: number,
) => {
  const wished = state.gameLogs.some(
    (l) =>
      l.user_id === userId && l.game_id === gameId && l.status === "wishlist",
  );
  const ranked = state.wishlistRanks.some(
    (r) => r.user_id === userId && r.game_id === gameId,
  );
  if (wished && !ranked) {
    const mine = state.wishlistRanks.filter((r) => r.user_id === userId);
    state.wishlistRanks.push({
      user_id: userId,
      game_id: gameId,
      position: mine.length ? Math.max(...mine.map((r) => r.position)) + 1 : 0,
    });
  } else if (!wished && ranked) {
    state.wishlistRanks = state.wishlistRanks.filter(
      (r) => !(r.user_id === userId && r.game_id === gameId),
    );
  }
};

export const createInMemoryRepos = (
  seed: SeedData = {},
): {
  repos: Repositories;
  state: InMemoryState;
  authAdmin: AuthAdmin;
  avatars: AvatarStore;
  communityImages: CommunityImageStore;
  eventImages: EventImageStore;
} => {
  const state: InMemoryState = {
    profiles: [...(seed.profiles ?? [])],
    games: [...(seed.games ?? [])],
    gamePlatforms: [...(seed.gamePlatforms ?? [])],
    gameSystems: [...(seed.gameSystems ?? [])],
    gameGenres: [...(seed.gameGenres ?? [])],
    gameLogs: [...(seed.gameLogs ?? [])],
    reviews: [...(seed.reviews ?? [])],
    reviewVotes: [],
    friendships: [...(seed.friendships ?? [])],
    blocks: [...(seed.blocks ?? [])],
    threadFollows: [...(seed.threadFollows ?? [])],
    notifications: [...(seed.notifications ?? [])],
    platforms: [...(seed.platforms ?? [])],
    platformSystems: [...(seed.platformSystems ?? [])],
    genres: [...(seed.genres ?? [])],
    avatars: new Map(),
    communityThreads: [...(seed.communityThreads ?? [])],
    communityMessages: [...(seed.communityMessages ?? [])],
    communityVotes: [...(seed.communityVotes ?? [])],
    communityImages: new Map(),
    eventImages: new Map(),
    pushSubscriptions: [],
    activityEvents: [...(seed.activityEvents ?? [])],
    gameEvents: [...(seed.gameEvents ?? [])],
    igdbUsage: [...(seed.igdbUsage ?? [])],
    serverErrors: [...(seed.serverErrors ?? [])],
    clientErrors: [...(seed.clientErrors ?? [])],
    announcements: [],
    contentReports: [...(seed.contentReports ?? [])],
    feedback: [],
    feedbackAsks: [],
    followUps: [],
    friendWithReview: null,
    gameNews: [],
    firstSteps: [],
    wrappedShares: [...(seed.wrappedShares ?? [])],
    welcomeEvents: [],
    onboardings: [],
    onboardingGames: [],
    patchNoteDrafts: [],
    feedbackReady: [],
    gameRequests: [...(seed.gameRequests ?? [])],
    favouriteGames: [...(seed.favouriteGames ?? [])],
    wishlistRanks: [...(seed.wishlistRanks ?? [])],
    gameLists: (seed.gameLists ?? []).map((l) => ({ ...l })),
    gameListItems: [...(seed.gameListItems ?? [])],
    gameListVotes: [...(seed.gameListVotes ?? [])],
    gaming25s: (seed.gaming25s ?? []).map((g) => ({ ...g })),
    gaming25Picks: [...(seed.gaming25Picks ?? [])],
    gaming25Loves: [...(seed.gaming25Loves ?? [])],
    gaming25Plays: [],
    databaseBytes: seed.databaseBytes ?? 100 * 1024 * 1024,
    databaseSizes: [...(seed.databaseSizes ?? [])],
    gameRechecks: new Map(),
    events: (seed.events ?? []).map((e) => ({ ...e })),
    awardShows: (seed.awardShows ?? []).map((a) => ({ ...a })),
    awardCategories: (seed.awardCategories ?? []).map((c) => ({ ...c })),
    awardNominees: (seed.awardNominees ?? []).map((n) => ({ ...n })),
    awardPicks: [...(seed.awardPicks ?? [])],
    showcaseEvents: [...(seed.showcaseEvents ?? [])],
    showcaseReveals: (seed.showcaseReveals ?? []).map((r) => ({ ...r })),
    showcaseHype: [...(seed.showcaseHype ?? [])],
    giveaway: {
      giveaways: [...(seed.giveaway?.giveaways ?? [])],
      exclusions: [...(seed.giveaway?.exclusions ?? [])],
      winners: (seed.giveaway?.winners ?? []).map((w) => ({ ...w })),
      sends: [...(seed.giveaway?.sends ?? [])],
    },
    settings: new Map(Object.entries(seed.settings ?? {})),
    xpEvents: [...(seed.xpEvents ?? [])],
    tokenEvents: [],
    dailyChests: [],
    userBadges: [],
    userItems: [],
    shieldsUsed: [],
    taskDeals: [],
    taskFacts: new Map(),
    taskSwaps: [],
    userBackgrounds: [],
    progressMetrics: new Map(),
    emailLog: [],
    emailSends: [],
    emailMessages: [],
    unconfirmed: new Set(),
    notificationsSeenAt: new Map(),
  };

  let nextLogId = 1000;
  let nextReviewId = 2000;
  let nextGameId = 3000;
  let nextNotificationId = 4000;

  // the reviews_clear_notifications trigger
  const clearReviewNotifications = (reviewId: number) => {
    state.notifications = state.notifications.filter(
      (n) => n.dedupe_key !== `review_upvotes:${reviewId}`,
    );
  };

  const withPlatforms = (game: GameRow): GameRowWithPlatforms => ({
    ...game,
    game_platforms: state.gamePlatforms
      .filter((gp) => gp.game_id === game.id)
      .map((gp) => ({ platform_slug: gp.platform_slug })),
    game_systems: state.gameSystems
      .filter((gs) => gs.game_id === game.id)
      .map((gs) => ({ system_slug: gs.system_slug })),
  });

  const withGame = (log: GameLogRow): GameLogRowWithGame => {
    const game = state.games.find((g) => g.id === log.game_id);
    return { ...log, game: game ? withPlatforms(game) : null };
  };

  const asFriendProfile = (p: ProfileRow): FriendProfileRow => ({
    id: p.id,
    username: p.username,
    avatar_url: p.avatar_url,
    accent: p.accent,
    bio: p.bio,
    last_seen_at: p.last_seen_at,
    hide_online: p.hide_online,
  });

  const withActor = (n: NotificationRow): NotificationRowWithActor => {
    const actor = state.profiles.find((p) => p.id === n.actor_id);
    return { ...n, actor: actor ? asFriendProfile(actor) : null };
  };

  const withUsers = (f: FriendshipRow): FriendshipWithUsers => {
    const a = state.profiles.find((p) => p.id === f.user_a_id);
    const b = state.profiles.find((p) => p.id === f.user_b_id);
    return {
      ...f,
      user_a: a ? asFriendProfile(a) : null,
      user_b: b ? asFriendProfile(b) : null,
    };
  };

  /* Mirrors the review_cards view: the review with its author and the log
     it reviews flattened onto one row. */
  const withAuthor = (r: ReviewRow): ReviewRowJoined => {
    const author = state.profiles.find((p) => p.id === r.user_id);
    const log = state.gameLogs.find((l) => l.id === r.log_id);
    const game = state.games.find((g) => g.id === r.game_id);
    return {
      ...r,
      rating: log?.rating ?? null,
      hours_played: log?.hours_played ?? null,
      status: log?.status ?? null,
      played_status: log?.played_status ?? null,
      platform_slug: log?.platform_slug ?? null,
      system_slug: log?.system_slug ?? null,
      author_username: author?.username ?? null,
      author_first_name: author?.first_name ?? null,
      vote_count: state.reviewVotes.filter((v) => v.review_id === r.id).length,
      author_avatar_url: author?.avatar_url ?? null,
      author_accent: author?.accent ?? null,
      game_has_sexual_content: game?.has_sexual_content ?? false,
      author_last_seen_at: author?.last_seen_at ?? null,
      // The view inner-joins games, so a row without one cannot exist.
      game_title: game?.title ?? "",
      game_slug: game?.slug ?? "",
      game_cover_url: game?.cover_url ?? null,
      author_profile_visibility: author?.profile_visibility ?? null,
    };
  };

  /* What the real repository writes from an upstream game, links included.
     An empty description keeps the one the game had. */
  const findGame = (id: number) => state.games.find((g) => g.id === id);

  /** Logs grouped by a key, in first-seen order. */
  const groupBy = (logs: GameLogRow[], key: (l: GameLogRow) => string) => {
    const groups = new Map<string, GameLogRow[]>();
    for (const log of logs) {
      groups.set(key(log), [...(groups.get(key(log)) ?? []), log]);
    }
    return [...groups.values()];
  };
  const byPerson = (logs: GameLogRow[]) => groupBy(logs, (l) => l.user_id);
  const byGame = (logs: GameLogRow[]) =>
    groupBy(logs, (l) => `${l.user_id}:${l.game_id}`);

  /** log_rank() in SQL: the log that speaks for a person's game. */
  const headlineRow = (logs: GameLogRow[]): GameLogRow =>
    [...logs].sort(
      (a, b) =>
        logRank(a.status as GameStatus, a.played_status as PlayedStatus) -
          logRank(b.status as GameStatus, b.played_status as PlayedStatus) ||
        a.id - b.id,
    )[0]!;

  /** game_logs_user_game_system_unique, nulls not distinct. */
  const assertConsoleFree = (log: GameLogRow) => {
    const clash = state.gameLogs.some(
      (l) =>
        l.id !== log.id &&
        l.user_id === log.user_id &&
        l.game_id === log.game_id &&
        l.system_slug === log.system_slug,
    );
    if (clash) {
      throw AppError.conflict(
        "platform_taken",
        "You've already logged this game on that platform",
      );
    }
  };

  const applyExternal = (game: GameRow, external: ExternalGame) => {
    Object.assign(game, {
      igdb_id: external.externalId,
      slug: external.slug,
      title: external.title,
      ...(external.description ? { description: external.description } : {}),
      cover_url: external.coverUrl,
      box_art_url: external.boxArtUrl,
      banner_url: external.bannerUrl,
      release_date: external.releaseDate,
      ...(external.releasePrecision !== undefined
        ? { release_precision: external.releasePrecision }
        : {}),
      has_sexual_content: external.hasSexualContent,
      developers: external.developers,
      publishers: external.publishers,
      website: external.website,
      esrb_rating: external.esrbRating,
      critic_score: external.criticScore,
      igdb_rating_count: external.igdbRatingCount,
      similar_igdb_ids: external.similarIds,
      series_id: external.series?.id ?? null,
      series_name: external.series?.name ?? null,
      alt_covers: external.altCovers,
      alt_names: external.altNames,
      synced_at: now(),
    });
    state.gamePlatforms = state.gamePlatforms.filter(
      (gp) => gp.game_id !== game.id,
    );
    state.gameSystems = state.gameSystems.filter(
      (gs) => gs.game_id !== game.id,
    );
    for (const slug of external.platformSlugs) {
      state.gamePlatforms.push({ game_id: game.id, platform_slug: slug });
    }
    for (const slug of external.systemSlugs) {
      state.gameSystems.push({ game_id: game.id, system_slug: slug });
    }
  };

  let nextReportId = 1;
  let nextGameRequestId = 1;
  let nextDraftId = 1;
  const repos: Repositories = {
    sitemap: {
      async countGames() {
        return state.games.filter((g) => !g.has_sexual_content).length;
      },
      async games(offset, limit) {
        return state.games
          .filter((g) => !g.has_sexual_content)
          .sort((a, b) => a.id - b.id)
          .slice(offset, offset + limit)
          .map((g) => ({ id: g.id, lastmod: g.updated_at.slice(0, 10) }));
      },
      async similar() {
        return state.games
          .filter(
            (g) =>
              !g.has_sexual_content &&
              (g.igdb_rating_count ?? 0) >= 100 &&
              g.similar_igdb_ids.length > 0,
          )
          .sort((a, b) => a.id - b.id)
          .map((g) => ({ id: g.id, lastmod: g.updated_at.slice(0, 10) }));
      },
      async people() {
        const listed = new Map(
          state.profiles
            .filter(
              (p) =>
                (p.profile_visibility ?? "everyone") === "everyone" &&
                !p.hide_from_search,
            )
            .map((p) => [p.id, p.username]),
        );
        const day = (at: string) => at.slice(0, 10);
        return [
          ...[...listed.values()].map((username) => ({
            path: `/user/${username}`,
            lastmod: day(
              state.profiles.find((p) => p.username === username)!.updated_at ??
                new Date().toISOString(),
            ),
          })),
          ...state.gameLists
            .filter((l) => l.visibility === "everyone" && listed.has(l.user_id))
            .map((l) => ({
              path: `/user/${listed.get(l.user_id)}/lists/${l.id}`,
              lastmod: day(l.updated_at),
            })),
          ...state.gaming25s
            .filter((g) => listed.has(g.user_id))
            .map((g) => ({
              path: `/user/${listed.get(g.user_id)}/gaming-25`,
              lastmod: day(g.updated_at),
            })),
          ...state.reviews
            .filter(
              (r) =>
                r.is_public &&
                !r.contains_spoilers &&
                listed.has(r.user_id) &&
                r.body.trim().length >= 200 &&
                !state.games.find((g) => g.id === r.game_id)
                  ?.has_sexual_content,
            )
            .map((r) => ({
              path: `/review/${r.id}`,
              lastmod: day(r.updated_at),
            })),
        ];
      },
      async threads() {
        const adult = new Set(
          state.games.filter((g) => g.has_sexual_content).map((g) => g.id),
        );
        return state.communityThreads
          .filter((t) => t.game_id === null || !adult.has(t.game_id))
          .map((t) => ({
            id: t.id,
            lastmod: t.last_activity_at.slice(0, 10),
          }));
      },
    },
    reports: {
      async create(row) {
        const report: ContentReportRow = {
          ...row,
          id: nextReportId++,
          status: "open",
          created_at: new Date().toISOString(),
          resolved_at: null,
          resolved_by: null,
        };
        state.contentReports.push(report);
        return report;
      },
      async findOpen(reporterId, type, id) {
        return (
          state.contentReports.find(
            (r) =>
              r.reporter_id === reporterId &&
              r.target_type === type &&
              r.target_id === id &&
              r.status === "open",
          ) ?? null
        );
      },
      async findById(id) {
        return state.contentReports.find((r) => r.id === id) ?? null;
      },
      async list(status, from, to) {
        const matched = state.contentReports.filter((r) => r.status === status);
        return { rows: matched.slice(from, to + 1), total: matched.length };
      },
      async countOpenFor(type, id) {
        return state.contentReports.filter(
          (r) =>
            r.target_type === type && r.target_id === id && r.status === "open",
        ).length;
      },
      async closeOpenFor(type, id, status, by) {
        for (const r of state.contentReports) {
          if (
            r.target_type === type &&
            r.target_id === id &&
            r.status === "open"
          ) {
            Object.assign(r, { status, resolved_by: by, resolved_at: now() });
          }
        }
      },
      async close(id, status, by) {
        const r = state.contentReports.find((x) => x.id === id);
        if (r)
          Object.assign(r, { status, resolved_by: by, resolved_at: now() });
      },
    },
    feedback: {
      async create(row) {
        state.feedback.push({
          ...row,
          id: state.feedback.length + 1,
          created_at: new Date().toISOString(),
          read_at: null,
        });
      },
      async countSince(userId, since) {
        return state.feedback.filter(
          (f) => f.user_id === userId && f.created_at >= since,
        ).length;
      },
      async list({ show, kind, page, limit }) {
        const matched = state.feedback
          .filter(
            (f) =>
              (show === "all" ||
                (f.read_at === null) === (show === "unread")) &&
              (!kind || f.kind === kind),
          )
          .sort((a, b) => b.id - a.id);
        return {
          rows: matched.slice((page - 1) * limit, page * limit).map((f) => {
            const p = state.profiles.find((x) => x.id === f.user_id)!;
            return {
              ...f,
              profiles: {
                username: p.username,
                avatar_url: p.avatar_url,
                accent: p.accent ?? "indigo",
              },
            };
          }),
          total: matched.length,
        };
      },
      async setRead(id, readAt) {
        const row = state.feedback.find((f) => f.id === id);
        if (row) row.read_at = readAt;
        return !!row;
      },
      async unreadCount() {
        return state.feedback.filter((f) => f.read_at === null).length;
      },
      // The sums are the database's, and tested there.
      async summary() {
        return { average: null, people: 0, scores: [0, 0, 0, 0, 0], trend: [] };
      },
      async toAsk() {
        return state.feedbackReady.filter(
          (id) =>
            !state.feedbackAsks.some((a) => a.user_id === id) &&
            !state.feedback.some((f) => f.user_id === id),
        );
      },
      async markAsked(userIds) {
        for (const user_id of userIds)
          if (!state.feedbackAsks.some((a) => a.user_id === user_id))
            state.feedbackAsks.push({
              user_id,
              asked_at: new Date().toISOString(),
            });
      },
    },
    featureUses: {
      async record({ userId, kind, subjectId = null, data = {} }) {
        const again = state.activityEvents.some(
          (e) =>
            e.actor_id === userId &&
            e.kind === kind &&
            e.subject_id === subjectId &&
            JSON.stringify(e.data) === JSON.stringify(data) &&
            Date.parse(e.created_at) > Date.now() - 3_600_000,
        );
        if (again) return;
        state.activityEvents.push({
          id: (state.activityEvents.at(-1)?.id ?? 0) + 1,
          actor_id: userId,
          kind,
          game_id: null,
          subject_id: subjectId,
          data,
          created_at: new Date().toISOString(),
        });
      },
    },
    followUps: {
      async facts(userId, gameId) {
        const game = state.games.find((g) => g.id === gameId);
        const logs = state.gameLogs.filter(
          (l) => l.user_id === userId && l.game_id === gameId,
        );
        if (!game || logs.length === 0) return null;
        const favourites = state.favouriteGames.filter(
          (f) => f.user_id === userId,
        );
        const ratings = logs.flatMap((l) => l.rating ?? []);
        return {
          rating: ratings.length > 0 ? Math.max(...ratings) : null,
          done: logs.some((l) =>
            ["finished", "mastered", "shelved", "retired"].includes(
              l.played_status ?? "",
            ),
          ),
          reviewed: state.reviews.some(
            (r) => r.user_id === userId && r.game_id === gameId,
          ),
          favourite: favourites.some((f) => f.game_id === gameId),
          favourites: favourites.length,
          adult: game.has_sexual_content,
          // The database's to work out; a test says who.
          friend: state.friendWithReview?.username ?? null,
          friend_review_id: state.friendWithReview?.reviewId ?? null,
          backlog: new Set(
            state.gameLogs
              .filter(
                (l) =>
                  l.user_id === userId &&
                  l.status === "backlog" &&
                  l.game_id !== gameId,
              )
              .map((l) => l.game_id),
          ).size,
          playing: state.gameLogs.filter(
            (l) =>
              l.user_id === userId &&
              l.status === "playing" &&
              l.game_id !== gameId,
          ).length,
          last_offer:
            state.followUps.filter((f) => f.user_id === userId).at(-1)?.kind ??
            null,
        };
      },
      async claim(userId, gameId, kind) {
        const made = state.followUps.some(
          (f) => f.user_id === userId && f.game_id === gameId,
        );
        if (made) return false;
        state.followUps.push({
          user_id: userId,
          game_id: gameId,
          kind,
          made_at: new Date().toISOString(),
        });
        return true;
      },
      async gameNews() {
        return state.gameNews;
      },
    },
    onboarding: {
      async find(userId) {
        const row = state.onboardings.find((o) => o.user_id === userId);
        return row
          ? { aim: row.aim, step: row.step, genres: row.genres }
          : null;
      },
      async save(userId, { aim, step, genres }) {
        let row = state.onboardings.find((o) => o.user_id === userId);
        if (!row) {
          row = { user_id: userId, aim: null, step: "question", genres: [] };
          state.onboardings.push(row);
        }
        Object.assign(row, {
          aim: aim ?? row.aim,
          step: step ?? row.step,
          genres: genres ?? row.genres,
        });
        return { aim: row.aim, step: row.step, genres: row.genres };
      },
      async games(list, genres, from, limit) {
        return state.onboardingGames
          .filter(
            (g) =>
              g.list === list &&
              (list !== "wishlist" || genres.some((x) => x === g.genre)),
          )
          .slice(from, from + limit)
          .map(({ gameId, kind }) => ({ gameId, kind }));
      },
      async refreshGames() {
        return state.onboardingGames.length;
      },
      async loggedGameIds(userId, limit) {
        const ids = state.gameLogs
          .filter((l) => l.user_id === userId)
          .map((l) => l.game_id)
          .reverse();
        return [...new Set(ids)].slice(0, limit);
      },
      // Who has room for one is the database's to say, and tested there.
      async firstSteps() {
        return state.firstSteps;
      },
    },
    welcome: {
      async record(user_id, event) {
        state.welcomeEvents.push({ user_id, ...event });
      },
      // How far each got is the database's to work out, and tested there.
      async onboarding() {
        const result = {
          joined: 1,
          finished: 1,
          day_due: 1,
          day_games: 4,
          day_three: 1,
          week_due: 0,
          back_week: 0,
          month_due: 0,
          back_month: 0,
        };
        return {
          since: "2026-12-28T00:00:00Z",
          changed: 0,
          typical_seconds: 200,
          results: [
            { answer: "everyone", ...result },
            { answer: "played", ...result },
          ],
          journeys: {
            everyone: [
              { step: "joined", passed: 1, skipped: 0, nothing_to_ask: 0 },
            ],
          },
          genres: [],
          imports: [{ kind: "steam", started: 1, finished: 1 }],
          devices: [{ device: "phone", joined: 1, finished: 1 }],
        };
      },
      async progress() {
        return {
          since: "2026-12-25T00:00:00Z",
          joined: 1,
          imported: 0,
          logged: 0,
          logged_early: 0,
          steps: [
            {
              step: "joined",
              reached: 1,
              skipped: 0,
              stopped: 1,
              passed: 1,
              passed_skipping: 0,
              nothing_to_ask: 0,
              by_import: 0,
            },
          ],
          stuck: state.profiles.slice(0, 1).map((p) => ({
            id: p.id,
            username: p.username,
            avatar_url: p.avatar_url,
            accent: p.accent ?? "indigo",
            step: "joined" as const,
            joined_at: p.created_at,
          })),
        };
      },
      async path(userId) {
        const events = state.welcomeEvents.filter((e) => e.user_id === userId);
        const answer = state.onboardings.find((o) => o.user_id === userId);
        if (events.length === 0 && !answer) return null;
        const at = "2026-12-25T00:00:00Z";
        return {
          joined_at: at,
          confirmed_at: at,
          username_at: at,
          finished_at: null,
          first_log_at: null,
          aim: answer?.aim ?? null,
          first_aim: answer?.aim ?? null,
          aim_at: answer?.aim ? at : null,
          events: events.map(({ step, action, detail }) => ({
            ...({ step, action } as WelcomeEvent),
            detail: (detail as WelcomeEvent["detail"]) ?? null,
            at,
          })),
          errors: [],
        };
      },
    },
    patchNoteDrafts: {
      async list() {
        return [...state.patchNoteDrafts].reverse();
      },
      async create(note) {
        const draft = {
          id: nextDraftId++,
          note,
          updatedAt: new Date().toISOString(),
        };
        state.patchNoteDrafts.push(draft);
        return draft;
      },
      async update(id, note) {
        const draft = state.patchNoteDrafts.find((d) => d.id === id);
        if (draft) draft.note = note;
        return draft ?? null;
      },
      async remove(id) {
        const at = state.patchNoteDrafts.findIndex((d) => d.id === id);
        if (at >= 0) state.patchNoteDrafts.splice(at, 1);
        return at >= 0;
      },
    },
    gameRequests: {
      async create({ userId, title, note }) {
        const open = state.gameRequests.find(
          (r) =>
            r.user_id === userId &&
            r.status === "open" &&
            foldTitle(r.title) === foldTitle(title),
        );
        if (open) return open;
        const row: GameRequestRow = {
          id: nextGameRequestId++,
          user_id: userId,
          title,
          note,
          status: "open",
          created_at: new Date().toISOString(),
          resolved_at: null,
        };
        state.gameRequests.push(row);
        return row;
      },
      async list(status, from, to) {
        const matched = state.gameRequests
          .filter((r) => r.status === status)
          .sort(
            (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id,
          )
          .map((r) => ({
            ...r,
            requester:
              state.profiles.find((p) => p.id === r.user_id)?.username ?? null,
          }));
        return { rows: matched.slice(from, to + 1), total: matched.length };
      },
      async openTitleCounts() {
        const counts = new Map<string, number>();
        for (const r of state.gameRequests) {
          if (r.status !== "open") continue;
          const key = foldTitle(r.title);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return counts;
      },
      async resolve(id, status) {
        const r = state.gameRequests.find(
          (x) => x.id === id && x.status === "open",
        );
        if (!r) return null;
        Object.assign(r, { status, resolved_at: now() });
        return r;
      },
    },
    accountExport: {
      async collect(userId) {
        return {
          profile: (state.profiles.find((p) => p.id === userId) ??
            null) as Record<string, unknown> | null,
          gameLogs: state.gameLogs.filter((l) => l.user_id === userId),
          reviews: state.reviews.filter((r) => r.user_id === userId),
          reviewVotes: state.reviewVotes.filter((v) => v.user_id === userId),
          friendships: state.friendships.filter(
            (f) => f.user_a_id === userId || f.user_b_id === userId,
          ),
          blocks: state.blocks.filter((b) => b.blocker_id === userId),
          threadFollows: state.threadFollows.filter(
            (f) => f.user_id === userId,
          ),
          notifications: state.notifications.filter(
            (n) => n.user_id === userId,
          ),
          communityThreads: state.communityThreads.filter(
            (t) => t.author_id === userId,
          ),
          communityMessages: state.communityMessages.filter(
            (m) => m.author_id === userId,
          ),
          communityVotes: state.communityVotes.filter(
            (v) => v.user_id === userId,
          ),
          activeDays: [],
          activity: state.activityEvents.filter((e) => e.actor_id === userId),
          feedback: state.feedback.filter((f) => f.user_id === userId),
          feedbackAsks: state.feedbackAsks.filter((f) => f.user_id === userId),
          welcomeSteps: state.welcomeEvents.filter((e) => e.user_id === userId),
          onboarding: state.onboardings.filter((o) => o.user_id === userId),
          followUps: state.followUps.filter((f) => f.user_id === userId),
          reportsFiled: state.contentReports.filter(
            (r) => r.reporter_id === userId,
          ),
          gameRequests: state.gameRequests.filter((r) => r.user_id === userId),
          favouriteGames: state.favouriteGames.filter(
            (f) => f.user_id === userId,
          ),
          wishlistOrder: state.wishlistRanks.filter(
            (r) => r.user_id === userId,
          ),
          gameLists: state.gameLists.filter((l) => l.user_id === userId),
          gameListItems: state.gameListItems.filter((i) =>
            state.gameLists.some(
              (l) => l.id === i.list_id && l.user_id === userId,
            ),
          ),
          gameListVotes: state.gameListVotes.filter(
            (v) => v.user_id === userId,
          ),
          gaming25: state.gaming25s.filter((g) => g.user_id === userId),
          gaming25Picks: state.gaming25Picks.filter(
            (p) => p.user_id === userId,
          ),
          gaming25Loves: state.gaming25Loves.filter(
            (l) => l.user_id === userId,
          ),
          gaming25Plays: state.gaming25Plays.filter(
            (p) => p.user_id === userId,
          ),
          gaming25Asks: [],
          wrappedShares: state.wrappedShares.filter(
            (s) => s.user_id === userId,
          ),
          awardPicks: state.awardPicks.filter((p) => p.user_id === userId),
          showcaseHype: state.showcaseHype.filter((h) => h.user_id === userId),
          giveawayExclusions: state.giveaway.exclusions.filter(
            (x) => x.user_id === userId,
          ),
          giveawayWins: state.giveaway.winners.filter(
            (w) => w.user_id === userId,
          ),
          xpEvents: state.xpEvents.filter((e) => e.user_id === userId),
          tokenEvents: state.tokenEvents.filter((e) => e.user_id === userId),
          dailyChests: state.dailyChests.filter((c) => c.user_id === userId),
          badges: state.userBadges.filter((b) => b.user_id === userId),
          items: state.userItems.filter((i) => i.user_id === userId),
          backgrounds: state.userBackgrounds.filter(
            (b) => b.user_id === userId,
          ),
          streakShieldsUsed: state.shieldsUsed.filter(
            (s) => s.user_id === userId,
          ),
          taskDeals: state.taskDeals.filter((d) => d.user_id === userId),
          taskSwaps: state.taskSwaps.filter((s) => s.user_id === userId),
          pushDevices: state.pushSubscriptions
            .filter((p) => p.userId === userId)
            .map((p) =>
              toExportedPushDevice({
                endpoint: p.endpoint,
                user_agent: p.userAgent,
                created_at: p.createdAt,
              }),
            ),
          emailsSent: state.emailLog.filter((e) => e.user_id === userId),
          emailDeliveries: state.emailMessages
            .filter((m) => m.user_id === userId)
            .map(
              ({
                to_address,
                kind,
                subject,
                status,
                detail,
                sent_at,
                updated_at,
              }) => ({
                to_address,
                kind,
                subject,
                status,
                detail,
                sent_at,
                updated_at,
              }),
            ),
        };
      },
    },
    profiles: {
      async eraseTraces(id) {
        state.activityEvents = state.activityEvents.filter(
          (e) => e.actor_id !== id && e.subject_id !== id,
        );
        for (const e of state.gameEvents) {
          if (e.actor_id === id) e.actor_id = null;
        }
        for (const e of [...state.serverErrors, ...state.clientErrors]) {
          if (e.user_id === id) e.user_id = null;
        }
      },
      async findById(id) {
        return state.profiles.find((p) => p.id === id) ?? null;
      },
      async findByUsername(username) {
        return (
          state.profiles.find(
            (p) => p.username.toLowerCase() === username.toLowerCase(),
          ) ?? null
        );
      },
      async joinedSince(since, limit) {
        return state.profiles
          .filter((p) => p.created_at >= since && p.onboarded_at !== null)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, limit);
      },
      async usernamesOf(ids) {
        return new Set(
          state.profiles
            .filter((p) => ids.includes(p.id))
            .map((p) => p.username),
        );
      },
      async hidingOnline(ids) {
        return new Set(
          state.profiles
            .filter((p) => ids.includes(p.id) && p.hide_online)
            .map((p) => p.id),
        );
      },
      async search(query, from, to) {
        const matched = state.profiles.filter((p) =>
          query ? p.username.toLowerCase().includes(query.toLowerCase()) : true,
        );
        return { rows: matched.slice(from, to + 1), total: matched.length };
      },
      async update(id, patch) {
        const index = state.profiles.findIndex((p) => p.id === id);
        if (index === -1) throw new Error("profile not found");
        const updated = {
          ...state.profiles[index]!,
          ...patch,
          updated_at: now(),
        };
        state.profiles[index] = updated;
        return updated;
      },
      async usernameExists(username, excludingId) {
        return state.profiles.some(
          (p) =>
            p.username.toLowerCase() === username.toLowerCase() &&
            p.id !== excludingId,
        );
      },
      async touchLastSeen(id) {
        const profile = state.profiles.find((p) => p.id === id);
        if (profile) profile.last_seen_at = now();
      },
      async count() {
        return state.profiles.length;
      },
    },

    games: {
      async findById(id) {
        const game = state.games.find((g) => g.id === id);
        return game ? withPlatforms(game) : null;
      },
      async findByIgdbId(igdbId) {
        const game = state.games.find((g) => g.igdb_id === igdbId);
        return game ? withPlatforms(game) : null;
      },
      async findByIds(ids) {
        return state.games.filter((g) => ids.includes(g.id)).map(withPlatforms);
      },
      async shelf({ hours, releasedBefore }, limit, exceptIgdbIds) {
        return state.games
          .filter((g) => {
            const beat =
              ((hours?.of === "mainStory"
                ? g.time_to_beat_main_sort
                : g.time_to_beat_sort) ?? 0) / 3600;
            return (
              !g.has_sexual_content &&
              !!(g.box_art_url ?? g.cover_url) &&
              g.esrb_rating !== "Mature" &&
              g.esrb_rating !== "Adults Only" &&
              g.pegi_rating !== "18" &&
              g.single_player !== false &&
              !exceptIgdbIds.includes(g.igdb_id ?? 0) &&
              (!hours ||
                (beat >= hours.from && (!hours.to || beat <= hours.to))) &&
              (!releasedBefore ||
                (g.release_date !== null && g.release_date < releasedBefore))
            );
          })
          .sort((a, b) => b.log_count - a.log_count || a.id - b.id)
          .slice(0, limit)
          .map(withPlatforms);
      },
      async setBackdrops(id, backdrops) {
        const game = state.games.find((g) => g.id === id);
        if (game) game.backdrops = backdrops;
      },
      async setArtTone(id, url, tone) {
        const game = state.games.find((g) => g.id === id);
        if (game) Object.assign(game, { art_tone: tone, art_tone_url: url });
      },
      async list(query, from, to, excludeLoggedForUser, showSexualContent) {
        let rows = state.games;

        if (query.search) {
          rows = rows.filter((g) => tierOf(g, query.search!) !== null);
        }
        if (query.trending !== undefined) {
          rows = rows.filter((g) => g.is_trending === query.trending);
        }
        if (!showSexualContent) {
          rows = rows.filter((g) => !g.has_sexual_content);
        }
        if (query.platform) {
          const ids = new Set(
            state.gamePlatforms
              .filter((gp) => gp.platform_slug === query.platform)
              .map((gp) => gp.game_id),
          );
          rows = rows.filter((g) => ids.has(g.id));
        }
        if (query.system) {
          const ids = new Set(
            state.gameSystems
              .filter((gs) => query.system!.includes(gs.system_slug))
              .map((gs) => gs.game_id),
          );
          rows = rows.filter((g) => ids.has(g.id));
        }
        if (excludeLoggedForUser) {
          const logged = new Set(
            state.gameLogs
              .filter((l) => l.user_id === excludeLoggedForUser)
              .map((l) => l.game_id),
          );
          rows = rows.filter((g) => !logged.has(g.id));
        }

        if (query.forTeens) {
          rows = rows.filter(
            (g) =>
              g.esrb_rating !== "Mature" &&
              g.esrb_rating !== "Adults Only" &&
              g.pegi_rating !== "18",
          );
        }

        if (query.releasedAfter) {
          rows = rows.filter(
            (g) =>
              g.release_date !== null && g.release_date >= query.releasedAfter!,
          );
        }
        if (query.releasedBefore) {
          rows = rows.filter(
            (g) =>
              g.release_date !== null &&
              g.release_date <= query.releasedBefore!,
          );
        }
        // "Newest" means newest released, not newest guessed-at.
        if (query.sort === "released") {
          const today = new Date().toISOString().slice(0, 10);
          rows = rows.filter(
            (g) => g.release_date !== null && g.release_date <= today,
          );
        }
        if (query.sort === "upcoming") {
          const today = new Date().toISOString().slice(0, 10);
          rows = rows.filter(
            (g) => g.release_date !== null && g.release_date > today,
          );
        }
        // Only games with a time to sort by.
        if (query.sort === "shortest" || query.sort === "longest") {
          rows = rows.filter((g) => g.time_to_beat_main_sort != null);
        }

        // Mirrors the SQL sort map, tiebreaker included.
        const by = {
          title: (a: GameRow, b: GameRow) => a.title.localeCompare(b.title),
          released: (a: GameRow, b: GameRow) =>
            (b.release_date ?? "").localeCompare(a.release_date ?? ""),
          rating: (a: GameRow, b: GameRow) =>
            (b.avg_rating ?? -1) - (a.avg_rating ?? -1) ||
            b.rating_count - a.rating_count,
          critic: (a: GameRow, b: GameRow) =>
            (b.critic_score ?? -1) - (a.critic_score ?? -1),
          shortest: (a: GameRow, b: GameRow) =>
            a.time_to_beat_main_sort! - b.time_to_beat_main_sort!,
          longest: (a: GameRow, b: GameRow) =>
            b.time_to_beat_main_sort! - a.time_to_beat_main_sort!,
          // As game_acclaim() works it out in the database.
          acclaimed: (a: GameRow, b: GameRow) => {
            const acclaim = (g: GameRow) =>
              g.critic_score === null
                ? -1
                : (g.critic_score * (g.igdb_rating_count ?? 0) + 70 * 50) /
                  ((g.igdb_rating_count ?? 0) + 50);
            return (
              acclaim(b) - acclaim(a) ||
              (b.critic_score ?? -1) - (a.critic_score ?? -1)
            );
          },
          upcoming: (a: GameRow, b: GameRow) =>
            (a.release_date ?? "").localeCompare(b.release_date ?? ""),
          // As search_games ranks: the closer match, then the more played.
          relevance: (a: GameRow, b: GameRow) =>
            query.search
              ? Math.min(tierOf(a, query.search)!, 2) -
                  Math.min(tierOf(b, query.search)!, 2) ||
                (b.igdb_rating_count ?? -1) - (a.igdb_rating_count ?? -1)
              : b.log_count - a.log_count ||
                (b.igdb_rating_count ?? 0) - (a.igdb_rating_count ?? 0),
          // IGDB's rating count is the hidden second key, not a sort.
          // The trending set keeps IGDB's order, then the usual one.
          logged: (a: GameRow, b: GameRow) =>
            (query.trending === true
              ? (a.trending_rank ?? Infinity) - (b.trending_rank ?? Infinity)
              : 0) ||
            b.log_count - a.log_count ||
            (b.igdb_rating_count ?? 0) - (a.igdb_rating_count ?? 0),
        } as const;
        const compare = by[query.sort ?? "logged"];
        const sorted = [...rows].sort((a, b) => compare(a, b) || a.id - b.id);
        return {
          rows: sorted.slice(from, to + 1).map(withPlatforms),
          total: sorted.length,
        };
      },
      async searchLocal(term, limit, showSexualContent) {
        // No typo matches here: only the database can find those.
        const rows = state.games
          .filter((g) => showSexualContent || !g.has_sexual_content)
          .flatMap((g) => {
            const tier = tierOf(g, term);
            return tier === null ? [] : [{ g, tier }];
          })
          // Loose matches rank with typos, by popularity, as in the database.
          .sort(
            (a, b) =>
              Math.min(a.tier, 2) - Math.min(b.tier, 2) ||
              (b.g.igdb_rating_count ?? -1) - (a.g.igdb_rating_count ?? -1) ||
              a.g.id - b.g.id,
          )
          .slice(0, limit);
        return {
          rows: rows.map(({ g }) => withPlatforms(g)),
          exact: rows.length,
          named: rows.some(({ tier }) => tier === 0),
        };
      },
      async matchTitles(titles, showSexualContent) {
        return titles.flatMap((title, i) => {
          const best = state.games
            .filter((g) => showSexualContent || !g.has_sexual_content)
            .flatMap((g) => {
              const tier = tierOf(g, title);
              return tier === null ? [] : [{ g, tier }];
            })
            .sort((a, b) => a.tier - b.tier || a.g.id - b.g.id)[0];
          return best ? [{ ord: i + 1, id: best.g.id, tier: best.tier }] : [];
        });
      },
      async upsertMany(games) {
        const ids: number[] = [];
        for (const external of games) {
          const found = state.games.find(
            (g) => g.igdb_id === external.externalId,
          );
          let existing: GameRow;
          if (!found) {
            existing = {
              id: nextGameId++,
              igdb_id: external.externalId,
              slug: external.slug,
              title: external.title,
              description: "",
              cover_url: null,
              box_art_url: null,
              banner_url: null,
              release_date: null,
              has_sexual_content: false,
              developers: [],
              publishers: [],
              website: null,
              esrb_rating: null,
              is_trending: false,
              trending_rank: null,
              critic_score: null,
              igdb_rating_count: null,
              similar_igdb_ids: [],
              series_id: null,
              series_name: null,
              alt_covers: [],
              alt_names: [],
              log_count: 0,
              avg_rating: null,
              rating_count: 0,
              synced_at: now(),
              created_at: now(),
              updated_at: now(),
            };
            state.games.push(existing);
          } else {
            existing = found;
          }
          applyExternal(existing, external);
          ids.push(existing.id);
        }
        return ids;
      },
      async listSeries(seriesId, exceptId, limit, showSexualContent) {
        return state.games
          .filter((g) => g.series_id === seriesId && g.id !== exceptId)
          .filter((g) => showSexualContent || !g.has_sexual_content)
          .sort(
            (a, b) =>
              (b.igdb_rating_count ?? -1) - (a.igdb_rating_count ?? -1) ||
              (b.release_date ?? "").localeCompare(a.release_date ?? "") ||
              a.id - b.id,
          )
          .slice(0, limit)
          .map(withPlatforms);
      },
      async listByDeveloper(developer, exceptIds, limit, showSexualContent) {
        return state.games
          .filter(
            (g) =>
              g.developers.includes(developer) && !exceptIds.includes(g.id),
          )
          .filter((g) => showSexualContent || !g.has_sexual_content)
          .sort(
            (a, b) =>
              (b.igdb_rating_count ?? -1) - (a.igdb_rating_count ?? -1) ||
              a.id - b.id,
          )
          .slice(0, limit)
          .map(withPlatforms);
      },
      async listByIgdbIds(igdbIds, showSexualContent) {
        return igdbIds
          .map((id) => state.games.find((g) => g.igdb_id === id))
          .filter((g): g is GameRow => !!g)
          .filter((g) => showSexualContent || !g.has_sexual_content)
          .map(withPlatforms);
      },
      async existingIgdbIds(igdbIds) {
        return state.games
          .map((g) => g.igdb_id)
          .filter((id): id is number => id !== null && igdbIds.includes(id));
      },
      async setTrending(id, isTrending) {
        const game = state.games.find((g) => g.id === id);
        if (game) game.is_trending = isTrending;
      },
      // As set_games_time_to_beat does it: zero is no answer, past 200
      // hours (500 to 100%) is noise, a game not out has none, and the
      // sort figure waits for three submissions.
      async setTimesToBeat(rows) {
        const today = new Date().toISOString().slice(0, 10);
        const within = (seconds: number | null, hours: number) =>
          seconds && seconds <= hours * 3600 ? seconds : null;
        let changed = 0;
        for (const row of rows) {
          const game = state.games.find((g) => g.igdb_id === row.externalId);
          if (!game) continue;
          const out = !!game.release_date && game.release_date <= today;
          const next = {
            time_to_beat_hastily: out ? within(row.hastily, 200) : null,
            time_to_beat_normally: out ? within(row.normally, 200) : null,
            time_to_beat_completely: out ? within(row.completely, 500) : null,
            time_to_beat_count: out ? row.count : null,
          };
          if (
            (game.time_to_beat_hastily ?? null) === next.time_to_beat_hastily &&
            (game.time_to_beat_normally ?? null) ===
              next.time_to_beat_normally &&
            (game.time_to_beat_completely ?? null) ===
              next.time_to_beat_completely &&
            (game.time_to_beat_count ?? null) === next.time_to_beat_count
          )
            continue;
          Object.assign(game, next, {
            time_to_beat_sort:
              (next.time_to_beat_count ?? 0) >= 3
                ? next.time_to_beat_normally
                : null,
            // An endless game has no story to go by, however it was rushed.
            time_to_beat_main_sort:
              (next.time_to_beat_count ?? 0) >= 3 &&
              (row.normally ?? 0) <= 200 * 3600
                ? (next.time_to_beat_hastily ?? next.time_to_beat_normally)
                : null,
          });
          changed += 1;
        }
        return changed;
      },
      async upcomingToRecheck(limit) {
        const day = 24 * 60 * 60 * 1000;
        const from = new Date(Date.now() - 30 * day).toISOString().slice(0, 10);
        const stale = new Date(Date.now() - 2 * day).toISOString();
        return state.games
          .filter(
            (g) =>
              g.igdb_id !== null &&
              g.release_date !== null &&
              g.release_date >= from &&
              (g.synced_at === null || g.synced_at < stale) &&
              (state.gameRechecks.get(g.igdb_id) ?? "") < stale,
          )
          .sort((a, b) => (a.synced_at ?? "").localeCompare(b.synced_at ?? ""))
          .slice(0, limit)
          .map((g) => g.igdb_id!);
      },
      async markRechecked(igdbIds) {
        const at = new Date().toISOString();
        for (const id of igdbIds) state.gameRechecks.set(id, at);
      },
      async markTimesToBeatChecked(ids) {
        const now = new Date().toISOString();
        for (const g of state.games)
          if (ids.includes(g.id)) g.time_to_beat_checked_at = now;
      },
      async replaceTrending(ids) {
        for (const g of state.games) {
          const rank = ids.indexOf(g.id);
          g.is_trending = rank !== -1;
          g.trending_rank = rank === -1 ? null : rank + 1;
        }
      },
      async applyExternal(id, external) {
        const game = state.games.find((g) => g.id === id);
        if (game) applyExternal(game, external);
      },
      /* The SQL counts each person once: their hours summed across
         consoles, their quickest time to beat, their best completion. */
      async playratesStats(gameId) {
        const people = byPerson(
          state.gameLogs.filter((l) => l.game_id === gameId),
        );
        const mean = (values: (number | null)[]) => {
          const present = values.filter((v): v is number => v !== null);
          if (present.length === 0) return null;
          return (
            Math.round(
              (present.reduce((a, b) => a + b, 0) / present.length) * 10,
            ) / 10
          );
        };
        const present = (values: (number | null)[]) =>
          values.filter((v): v is number => v !== null);
        // Clamped per log, like the SQL: completed is not constrained to total.
        const completions = people
          .map((logs) =>
            present(
              logs.map((l) =>
                (l.achievements_total ?? 0) > 0
                  ? Math.min(
                      1,
                      (l.achievements_completed ?? 0) /
                        (l.achievements_total ?? 1),
                    )
                  : null,
              ),
            ),
          )
          .filter((c) => c.length > 0)
          .map((c) => Math.max(...c));
        return {
          avgHoursPlayed: mean(
            people.map((logs) => {
              const hours = present(logs.map((l) => l.hours_played));
              return hours.length ? hours.reduce((a, b) => a + b, 0) : null;
            }),
          ),
          avgHoursToBeat: mean(
            people.map((logs) => {
              const hours = present(logs.map((l) => l.hours_to_beat));
              return hours.length ? Math.min(...hours) : null;
            }),
          ),
          avgCompletion:
            completions.length === 0
              ? null
              : completions.reduce((a, b) => a + b, 0) / completions.length,
          achievementTrackedCount: completions.length,
        };
      },

      /* One bucket per person, by the log that speaks for the game. */
      async statusCounts(gameId) {
        const byStatus: Record<string, number> = {
          played: 0,
          playing: 0,
          backlog: 0,
          wishlist: 0,
        };
        const byPlayedStatus: Record<string, number> = {
          finished: 0,
          mastered: 0,
          shelved: 0,
          retired: 0,
        };

        for (const logs of byPerson(
          state.gameLogs.filter((l) => l.game_id === gameId),
        )) {
          const log = headlineRow(logs);
          byStatus[log.status] = (byStatus[log.status] ?? 0) + 1;
          if (log.status === "played" && log.played_status) {
            byPlayedStatus[log.played_status] =
              (byPlayedStatus[log.played_status] ?? 0) + 1;
          }
        }
        return { byStatus, byPlayedStatus };
      },
      async ratingSummary(gameId) {
        const ratings = byPerson(
          state.gameLogs.filter(
            (l) => l.game_id === gameId && l.rating !== null,
          ),
        ).map(
          (logs) =>
            logs.reduce((a, l) => a + Number(l.rating), 0) / logs.length,
        );
        const buckets = new Array<number>(20).fill(0);
        for (const rating of ratings) {
          const index = Math.min(19, Math.floor(rating * 2));
          buckets[index] = (buckets[index] ?? 0) + 1;
        }
        if (ratings.length === 0) return { average: null, count: 0, buckets };
        const sum = ratings.reduce((a, b) => a + b, 0);
        return {
          average: Math.round((sum / ratings.length) * 100) / 100,
          count: ratings.length,
          buckets,
        };
      },
      async count() {
        return state.games.length;
      },
      async refreshTotals() {
        return 0;
      },
    },

    gameLogs: {
      async listByUser(userId, query, from, to) {
        const rows = state.gameLogs.filter((l) => {
          if (l.user_id !== userId) return false;
          if (query.status && l.status !== query.status) return false;
          const ended = query.playedStatus?.[0];
          if (ended === "none") return l.played_status === null;
          if (ended) return l.played_status === ended;
          return true;
        });

        /* Derived rather than read off the row, which is what the generated
           column in the database holds. */
        const completion = (l: GameLogRow) =>
          l.achievements_total
            ? (l.achievements_completed ?? 0) / l.achievements_total
            : null;

        const sortKey = (l: GameLogRow): string | number | null => {
          const game = state.games.find((g) => g.id === l.game_id);
          switch (query.sort) {
            case "rating":
              return l.rating;
            case "gameRating":
              return game?.avg_rating ?? null;
            case "critic":
              return game?.critic_score ?? null;
            case "played":
              // Mirrors greatest(start_date, finish_date) in the database.
              return (
                [l.start_date, l.finish_date]
                  .filter((d): d is string => !!d)
                  .sort()
                  .at(-1) ?? null
              );
            case "title":
              return game?.title ?? null;
            case "released":
              return game?.release_date ?? null;
            case "completion":
              return completion(l);
            case "hoursPlayed":
              return l.hours_played;
            case "hoursToBeat":
              return l.hours_to_beat;
            case "added":
              return l.created_at;
            case "ending":
              return l.rating;
            case "hype":
              return l.hype;
            case "gameTimeToBeat":
              return game?.time_to_beat_hastily ?? null;
          }
        };

        const sorted = [...rows].sort((a, b) => {
          const x = sortKey(a);
          const y = sortKey(b);
          // Nothing to sort on goes last whichever way the rest is facing.
          if (x === null && y === null) return b.id - a.id;
          if (x === null) return 1;
          if (y === null) return -1;
          if (x === y) return b.id - a.id;
          const ahead = x < y ? -1 : 1;
          return query.direction === "asc" ? ahead : -ahead;
        });

        return {
          rows: sorted.slice(from, to + 1).map(withGame),
          total: sorted.length,
        };
      },
      async shelfByUser(userId, query, from, to) {
        const games = byGame(state.gameLogs.filter((l) => l.user_id === userId))
          .filter((logs) => {
            if (query.status && !logs.some((l) => l.status === query.status)) {
              return false;
            }
            if (!query.playedStatus) return true;
            return logs.some(
              (l) =>
                l.status === "played" &&
                query.playedStatus!.includes(
                  (l.played_status ?? "none") as never,
                ),
            );
          })
          .map((logs) => ({ logs, game: findGame(logs[0]!.game_id) }))
          .filter(
            ({ game }) =>
              !query.q ||
              (game?.title ?? "").toLowerCase().includes(query.q.toLowerCase()),
          )
          .filter(
            ({ logs }) =>
              !query.system ||
              logs.some(
                (l) =>
                  !!l.system_slug &&
                  query.system!.includes(l.system_slug) &&
                  (!query.status || l.status === query.status),
              ),
          )
          .filter(
            ({ logs }) =>
              !query.genre ||
              state.gameGenres.some(
                (g) =>
                  g.game_id === logs[0]!.game_id &&
                  query.genre!.includes(g.genre_slug),
              ),
          )
          .filter(({ logs }) => {
            if (!query.common) return true;
            return state.gameLogs.some(
              (l) =>
                l.user_id === query.common!.viewerId &&
                l.game_id === logs[0]!.game_id,
            );
          });

        const sortKey = ({
          logs,
          game,
        }: (typeof games)[number]): string | number | null => {
          const present = <T>(values: (T | null)[]) =>
            values.filter((v): v is T => v !== null);
          switch (query.sort) {
            case "rating": {
              const rated = present(logs.map((l) => l.rating)).map(Number);
              return rated.length
                ? rated.reduce((a, b) => a + b, 0) / rated.length
                : null;
            }
            case "gameRating":
              return game?.avg_rating ?? null;
            case "critic":
              return game?.critic_score ?? null;
            case "played":
              return (
                present(logs.flatMap((l) => [l.start_date, l.finish_date]))
                  .sort()
                  .at(-1) ?? null
              );
            case "title":
              return game?.title ?? null;
            case "released":
              return game?.release_date ?? null;
            case "completion": {
              const done = present(
                logs.map((l) =>
                  l.achievements_total
                    ? (l.achievements_completed ?? 0) / l.achievements_total
                    : null,
                ),
              );
              return done.length ? Math.max(...done) : null;
            }
            // Summed and the quickest, as the rollup view has them.
            case "hoursPlayed": {
              const hours = present(logs.map((l) => l.hours_played));
              return hours.length ? hours.reduce((a, b) => a + b, 0) : null;
            }
            case "hoursToBeat": {
              const hours = present(logs.map((l) => l.hours_to_beat));
              return hours.length ? Math.min(...hours) : null;
            }
            case "added":
              return logs.map((l) => l.created_at).sort()[0]!;
            // The best of the played logs', as ending_rank in the view.
            case "ending": {
              const ranks = logs
                .filter((l) => l.status === "played")
                .map((l) => ENDING_RANK[l.played_status ?? ""] ?? 0);
              return ranks.length ? Math.max(...ranks) : null;
            }
            // The most hyped backlog log's, as hype in the view.
            case "hype": {
              const hype = present(
                logs.filter((l) => l.status === "backlog").map((l) => l.hype),
              );
              return hype.length ? Math.max(...hype) : null;
            }
            case "gameTimeToBeat":
              return (
                game?.time_to_beat_hastily ??
                game?.time_to_beat_normally ??
                null
              );
          }
        };
        const latest = (g: (typeof games)[number]) =>
          Math.max(...g.logs.map((l) => l.id));

        const sorted = [...games].sort((a, b) => {
          const x = sortKey(a);
          const y = sortKey(b);
          if (x === null && y === null) return latest(b) - latest(a);
          if (x === null) return 1;
          if (y === null) return -1;
          if (x === y) return latest(b) - latest(a);
          const ahead = x < y ? -1 : 1;
          return query.direction === "asc" ? ahead : -ahead;
        });

        return {
          gameIds: sorted.slice(from, to + 1).map((g) => g.logs[0]!.game_id),
          total: sorted.length,
        };
      },
      async findOwn(userId, logId) {
        const log = state.gameLogs.find(
          (l) => l.id === logId && l.user_id === userId,
        );
        return log ? withGame(log) : null;
      },
      async listByUserAndGame(userId, gameId) {
        return this.listByUserAndGames(userId, [gameId]);
      },
      async listByUserAndGames(userId, gameIds) {
        return state.gameLogs
          .filter((l) => l.user_id === userId && gameIds.includes(l.game_id))
          .sort(
            (a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id,
          )
          .map(withGame);
      },
      async create(userId, gameId, patch) {
        const row: GameLogRow = {
          id: nextLogId++,
          user_id: userId,
          game_id: gameId,
          status: "played",
          played_status: null,
          rating: null,
          hours_played: null,
          hours_to_beat: null,
          start_date: null,
          finish_date: null,
          system_slug: null,
          completion: null,
          last_played: null,
          hype: null,
          platform_slug: null,
          achievements_total: null,
          achievements_completed: null,
          created_at: now(),
          updated_at: now(),
          ...patch,
        };
        assertConsoleFree(row);
        state.gameLogs.push(row);
        syncWishlistRank(state, userId, gameId);
        return withGame(row);
      },
      async createMany(userId, logs) {
        for (const { gameId } of logs) {
          if (!state.games.some((g) => g.id === gameId)) {
            throw AppError.validation(
              "Some of those games aren't in the catalogue",
            );
          }
        }
        for (const { gameId, patch } of logs) {
          await this.create(userId, gameId, patch);
        }
        return logs.length;
      },
      async update(id, patch) {
        const log = state.gameLogs.find((l) => l.id === id);
        if (!log) throw new Error("game log not found");
        assertConsoleFree({ ...log, ...patch });
        const before = log.game_id;
        Object.assign(log, patch, { updated_at: now() });
        syncWishlistRank(state, log.user_id, before);
        syncWishlistRank(state, log.user_id, log.game_id);
        return withGame(log);
      },
      async remove(id) {
        const gone = state.gameLogs.find((l) => l.id === id);
        state.gameLogs = state.gameLogs.filter((l) => l.id !== id);
        if (gone) syncWishlistRank(state, gone.user_id, gone.game_id);
        // reviews_log_fk cascades
        for (const r of state.reviews) {
          if (r.log_id === id) clearReviewNotifications(r.id);
        }
        state.reviews = state.reviews.filter((r) => r.log_id !== id);
      },
      async wishlistGameIds(userId) {
        return state.wishlistRanks
          .filter((r) => r.user_id === userId)
          .sort((a, b) => a.position - b.position)
          .map((r) => r.game_id);
      },
      async setWishlistOrder(userId, gameIds) {
        for (const r of state.wishlistRanks) {
          const at = gameIds.indexOf(r.game_id);
          if (r.user_id === userId && at >= 0) r.position = at;
        }
      },
      async shelfConsoles(userId, status) {
        return [
          ...new Set(
            state.gameLogs
              .filter(
                (l) =>
                  l.user_id === userId && l.status === status && l.system_slug,
              )
              .map((l) => l.system_slug as string),
          ),
        ].sort();
      },
      async shelfGenres(userId, status) {
        const onShelf = new Set(
          state.gameLogs
            .filter((l) => l.user_id === userId && l.status === status)
            .map((l) => l.game_id),
        );
        return [
          ...new Set(
            state.gameGenres
              .filter((g) => onShelf.has(g.game_id))
              .map((g) => g.genre_slug),
          ),
        ].sort();
      },
      async genresOf(gameIds) {
        const byGame = new Map<number, string[]>();
        for (const g of state.gameGenres) {
          if (!gameIds.includes(g.game_id)) continue;
          byGame.set(g.game_id, [
            ...(byGame.get(g.game_id) ?? []),
            g.genre_slug,
          ]);
        }
        return byGame;
      },
      async count() {
        return state.gameLogs.length;
      },
      async summariesByUser(userId) {
        return state.gameLogs
          .filter((l) => l.user_id === userId)
          .map((l) => ({
            id: l.id,
            game_id: l.game_id,
            system_slug: l.system_slug,
            status: l.status,
            played_status: l.played_status,
            rating: l.rating,
            hype: l.hype ?? null,
          }));
      },
      /* Mirrors user_log_stats(): shelf counts are games, with a game on
         every shelf one of its logs is on; the rating is over games. */
      async statsByUser(userId, year) {
        const rows = state.gameLogs.filter(
          (l) =>
            l.user_id === userId &&
            (year === undefined ||
              (["played", "playing"].includes(l.status) &&
                [l.finish_date, l.start_date].some((d) =>
                  d?.startsWith(String(year)),
                ))),
        );
        const games = byGame(rows);

        const byStatus: Record<string, number> = {
          played: 0,
          playing: 0,
          backlog: 0,
          wishlist: 0,
        };
        for (const logs of games) {
          for (const status of new Set(logs.map((l) => l.status))) {
            byStatus[status] = (byStatus[status] ?? 0) + 1;
          }
        }
        const hoursPlayed = rows.reduce(
          (sum, l) => sum + Number(l.hours_played ?? 0),
          0,
        );
        const means = games
          .map((logs) => logs.filter((l) => l.rating !== null))
          .filter((rated) => rated.length > 0)
          .map(
            (rated) =>
              rated.reduce((a, l) => a + Number(l.rating), 0) / rated.length,
          );

        return {
          logCount: rows.length,
          gameCount: games.length,
          byStatus,
          hoursPlayed: Math.round(hoursPlayed * 10) / 10,
          averageRating:
            means.length === 0
              ? null
              : Math.round(
                  (means.reduce((a, b) => a + b, 0) / means.length) * 100,
                ) / 100,
          ratingCount: means.length,
        };
      },
    },

    reviews: {
      async findById(id) {
        const row = state.reviews.find((r) => r.id === id);
        return row ? withAuthor(row) : null;
      },

      reactions: createMemoryReactionRepo(
        () => state.reviewVotes,
        (next) => (state.reviewVotes = next),
        "review_id",
      ),

      async listRecent(from, to, showSexualContent, without) {
        const explicit = new Set(
          state.games.filter((g) => g.has_sexual_content).map((g) => g.id),
        );
        const rows = state.reviews
          .filter((r) => r.is_public && !without?.has(r.user_id))
          .filter((r) => showSexualContent || !explicit.has(r.game_id))
          .sort(
            (a, b) =>
              Date.parse(b.created_at) - Date.parse(a.created_at) ||
              b.id - a.id,
          );
        return {
          rows: rows.slice(from, to + 1).map(withAuthor),
          total: rows.length,
        };
      },

      async listByGame(gameId, viewerId, from, to, sort, without) {
        const rows = state.reviews
          .filter(
            (r) =>
              r.game_id === gameId &&
              (r.is_public || r.user_id === viewerId) &&
              !without?.has(r.user_id),
          )
          .sort((a, b) => {
            if (sort === "rating-high" || sort === "rating-low") {
              const ra = withAuthor(a).rating;
              const rb = withAuthor(b).rating;
              // Unrated last, whichever direction.
              if (ra === null || rb === null) {
                if (ra !== rb) return ra === null ? 1 : -1;
              } else if (ra !== rb) {
                return sort === "rating-high" ? rb - ra : ra - rb;
              }
              return a.id - b.id;
            }
            const delta = a.created_at.localeCompare(b.created_at);
            return (sort === "oldest" ? delta : -delta) || a.id - b.id;
          });
        return {
          rows: rows.slice(from, to + 1).map(withAuthor),
          total: rows.length,
        };
      },
      async listByUser(userId, viewerId, from, to, showSexualContent) {
        const explicit = new Set(
          state.games.filter((g) => g.has_sexual_content).map((g) => g.id),
        );
        const rows = state.reviews.filter(
          (r) =>
            r.user_id === userId &&
            (viewerId === userId || r.is_public) &&
            (showSexualContent || !explicit.has(r.game_id)),
        );
        return {
          rows: rows.slice(from, to + 1).map(withAuthor),
          total: rows.length,
        };
      },
      async findByUserAndGame(userId, gameId) {
        const review = state.reviews
          .filter((r) => r.user_id === userId && r.game_id === gameId)
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
        return review ? withAuthor(review) : null;
      },
      async findByLog(logId) {
        const review = state.reviews.find((r) => r.log_id === logId);
        return review ? withAuthor(review) : null;
      },
      async listByLogs(logIds) {
        return state.reviews
          .filter((r) => logIds.includes(r.log_id))
          .map(withAuthor);
      },
      async upsertForLog(userId, gameId, logId, patch) {
        const existing = state.reviews.find((r) => r.log_id === logId);
        if (existing) {
          Object.assign(existing, patch, { updated_at: now() });
          return { row: withAuthor(existing), created: false };
        }
        const row: ReviewRow = {
          id: nextReviewId++,
          user_id: userId,
          game_id: gameId,
          log_id: logId,
          created_at: now(),
          updated_at: now(),
          ...patch,
        };
        state.reviews.push(row);
        return { row: withAuthor(row), created: true };
      },
      async remove(id) {
        state.reviews = state.reviews.filter((r) => r.id !== id);
        clearReviewNotifications(id);
      },
    },

    friends: {
      async activityFor(viewerId, from, to, showSexualContent) {
        const friendIds = new Set(
          state.friendships
            .filter(
              (f) =>
                f.status === "accepted" &&
                (f.user_a_id === viewerId || f.user_b_id === viewerId),
            )
            .map((f) => (f.user_a_id === viewerId ? f.user_b_id : f.user_a_id)),
        );

        // Mirrors friend_activity: "only me" leaves the feed.
        const hidden = new Set(
          state.profiles
            .filter((p) => p.profile_visibility === "private")
            .map((p) => p.id),
        );

        const rows = state.gameLogs
          .filter((l) => friendIds.has(l.user_id) && !hidden.has(l.user_id))
          .sort(
            (a, b) =>
              Date.parse(b.updated_at) - Date.parse(a.updated_at) ||
              b.id - a.id,
          )
          .map((l) => {
            const actor = state.profiles.find((p) => p.id === l.user_id);
            const game = state.games.find((g) => g.id === l.game_id);
            return {
              log_id: l.id,
              user_id: l.user_id,
              game_id: l.game_id,
              status: l.status,
              played_status: l.played_status,
              rating: l.rating,
              hours_played: l.hours_played,
              updated_at: l.updated_at,
              actor_username: actor?.username ?? "",
              actor_avatar_url: actor?.avatar_url ?? null,
              actor_accent: actor?.accent ?? null,
              game_has_sexual_content: game?.has_sexual_content ?? false,
              // As the view does: no time for a friend who hides it.
              actor_last_seen_at:
                actor && (!actor.hide_online || actor.online_to_friends)
                  ? (actor.last_seen_at ?? "")
                  : null,
              game_title: game?.title ?? "",
              game_cover_url: game?.cover_url ?? null,
              system_slug: l.system_slug,
            };
          })
          .filter((row) => showSexualContent || !row.game_has_sexual_content);

        return { rows: rows.slice(from, to + 1), total: rows.length };
      },

      // The SQL ranks; this only finds who would be in the list at all.
      async tasteMatches(userId, limit) {
        const rated = (id: string) =>
          new Map(
            state.gameLogs
              .filter((l) => l.user_id === id && l.rating !== null)
              .map((l) => [l.game_id, l.rating!]),
          );
        const mine = rated(userId);
        const friendIds = new Set(
          state.friendships
            .filter(
              (f) =>
                f.status === "accepted" &&
                (f.user_a_id === userId || f.user_b_id === userId),
            )
            .map((f) => (f.user_a_id === userId ? f.user_b_id : f.user_a_id)),
        );
        return state.profiles
          .filter(
            (p) =>
              p.id !== userId &&
              !friendIds.has(p.id) &&
              p.profile_visibility === "everyone",
          )
          .flatMap((p) => {
            const both = [...rated(p.id)].filter(([game]) => mine.has(game));
            if (both.length < 3) return [];
            const agreement =
              both.reduce(
                (sum, [game, r]) =>
                  sum + 1 - Math.abs(r - mine.get(game)!) / 10,
                0,
              ) / both.length;
            return [
              {
                ...p,
                shared: both.length,
                agreement: Math.round(agreement * 100),
              },
            ];
          })
          .slice(0, limit);
      },
      // As the SQL: played or playing, adult games left out.
      async sharedPlayers(userId, limit) {
        const plays = (id: string) =>
          new Set(
            state.gameLogs
              .filter(
                (l) =>
                  l.user_id === id &&
                  (l.status === "played" || l.status === "playing") &&
                  !state.games.find((g) => g.id === l.game_id)
                    ?.has_sexual_content,
              )
              .map((l) => l.game_id),
          );
        const mine = plays(userId);
        const friendIds = new Set(
          state.friendships
            .filter(
              (f) =>
                f.status === "accepted" &&
                (f.user_a_id === userId || f.user_b_id === userId),
            )
            .map((f) => (f.user_a_id === userId ? f.user_b_id : f.user_a_id)),
        );
        return state.profiles
          .filter(
            (p) =>
              p.id !== userId &&
              !friendIds.has(p.id) &&
              p.profile_visibility === "everyone",
          )
          .flatMap((p) => {
            const both = [...plays(p.id)]
              .filter((g) => mine.has(g))
              .map((id) => {
                const game = state.games.find((g) => g.id === id);
                return {
                  id,
                  bare: game?.box_art_url || game?.cover_url ? 0 : 1,
                  sharers: state.profiles.filter(
                    (o) => o.id !== userId && plays(o.id).has(id),
                  ).length,
                  logs: game?.log_count ?? 0,
                };
              })
              .sort(
                (a, b) =>
                  a.bare - b.bare ||
                  a.sharers - b.sharers ||
                  b.logs - a.logs ||
                  a.id - b.id,
              )
              .map((g) => g.id);
            return both.length
              ? [{ ...p, shared: both.length, game_ids: both.slice(0, 5) }]
              : [];
          })
          .sort((a, b) => b.shared - a.shared)
          .slice(0, limit);
      },
      /* As the SQL, whose own tests hold the finer rules: who may be shown,
         what they share, and which game's picture. */
      async peopleLikeYou(userId, limit) {
        const known = (id: string) =>
          new Map(
            state.gameLogs
              .filter(
                (l) =>
                  l.user_id === id &&
                  (l.status === "played" ||
                    l.status === "playing" ||
                    l.rating !== null) &&
                  !state.games.find((g) => g.id === l.game_id)
                    ?.has_sexual_content,
              )
              .map((l) => [l.game_id, l.rating]),
          );
        const mine = known(userId);
        const people = [];
        for (const p of state.profiles) {
          const between = (a: string, b: string) =>
            (a === userId && b === p.id) || (a === p.id && b === userId);
          const from = p.friend_requests_from ?? "everyone";
          if (
            p.id === userId ||
            p.profile_visibility !== "everyone" ||
            state.friendships.some((f) => between(f.user_a_id, f.user_b_id)) ||
            state.blocks.some((b) => between(b.blocker_id, b.blocked_id)) ||
            from === "nobody" ||
            (from === "friends_of_friends" &&
              !(await repos.friends.hasMutualFriend(userId, p.id)))
          ) {
            continue;
          }
          const both = [...known(p.id)].filter(([game]) => mine.has(game));
          if (both.length === 0) continue;
          const gaps = both.flatMap(([game, r]) => {
            const m = mine.get(game);
            return r != null && m != null ? [Math.abs(r - m)] : [];
          });
          const agreement =
            1 - gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length / 10;
          const teen = both.find(([id]) => {
            const g = state.games.find((x) => x.id === id);
            return (
              !!g?.banner_url &&
              ["Early Childhood", "Everyone", "Everyone 10+", "Teen"].includes(
                g.esrb_rating ?? "",
              )
            );
          });
          people.push({
            ...p,
            shared: both.length,
            agreement:
              gaps.length >= 3 && agreement >= 0.7
                ? Math.round(agreement * 100)
                : null,
            game_ids: both.slice(0, 4).map(([id]) => id),
            art_game_id: teen?.[0] ?? null,
          });
        }
        return people
          .sort(
            (a, b) =>
              (b.agreement ?? -1) - (a.agreement ?? -1) || b.shared - a.shared,
          )
          .slice(0, limit);
      },
      /* As the SQL: who has earned the most, under the limits above. */
      async activeMembers(userId, limit) {
        const found = [];
        for (const p of state.profiles) {
          const between = (a: string, b: string) =>
            (a === userId && b === p.id) || (a === p.id && b === userId);
          const xp = state.xpEvents
            .filter((e) => e.user_id === p.id)
            .reduce((sum, e) => sum + e.xp, 0);
          if (
            xp === 0 ||
            p.id === userId ||
            p.profile_visibility !== "everyone" ||
            (p.friend_requests_from ?? "everyone") !== "everyone" ||
            state.friendships.some((f) => between(f.user_a_id, f.user_b_id)) ||
            state.blocks.some((b) => between(b.blocker_id, b.blocked_id))
          ) {
            continue;
          }
          const game_ids = state.gameLogs
            .filter((l) => l.user_id === p.id && l.status === "played")
            .map((l) => l.game_id)
            .slice(0, 3);
          found.push({ ...p, xp, game_ids });
        }
        return found.sort((a, b) => b.xp - a.xp).slice(0, limit);
      },
      async gameFans(gameId, limit) {
        return state.gameLogs
          .filter(
            (l) => l.game_id === gameId && l.rating !== null && l.rating >= 8,
          )
          .flatMap((l) => {
            const p = state.profiles.find((x) => x.id === l.user_id);
            return p && p.profile_visibility === "everyone"
              ? [{ ...p, rating: l.rating! }]
              : [];
          })
          .sort((a, b) => b.rating - a.rating)
          .slice(0, limit);
      },
      async listForUser(userId) {
        return state.friendships
          .filter((f) => f.user_a_id === userId || f.user_b_id === userId)
          .map(withUsers);
      },
      async find(x, y) {
        const [a, b] = orderPair(x, y);
        return (
          state.friendships.find(
            (f) => f.user_a_id === a && f.user_b_id === b,
          ) ?? null
        );
      },
      async create(requesterId, targetId) {
        const [a, b] = orderPair(requesterId, targetId);
        const row: FriendshipRow = {
          user_a_id: a,
          user_b_id: b,
          status: "pending",
          requested_by: requesterId,
          created_at: now(),
          updated_at: now(),
        };
        state.friendships.push(row);
        return withUsers(row);
      },
      async accept(x, y) {
        const [a, b] = orderPair(x, y);
        const row = state.friendships.find(
          (f) => f.user_a_id === a && f.user_b_id === b,
        );
        if (!row) throw new Error("friendship not found");
        row.status = "accepted";
        return withUsers(row);
      },
      async decline(x, y) {
        const [a, b] = orderPair(x, y);
        const row = state.friendships.find(
          (f) => f.user_a_id === a && f.user_b_id === b,
        );
        if (row) row.status = "declined";
      },
      async reopen(requesterId, targetId) {
        const [a, b] = orderPair(requesterId, targetId);
        const row = state.friendships.find(
          (f) => f.user_a_id === a && f.user_b_id === b,
        );
        if (!row) throw new Error("friendship not found");
        row.status = "pending";
        row.requested_by = requesterId;
        return withUsers(row);
      },
      async remove(x, y) {
        const [a, b] = orderPair(x, y);
        state.friendships = state.friendships.filter(
          (f) => !(f.user_a_id === a && f.user_b_id === b),
        );
      },
      async hasMutualFriend(x, y) {
        const friendsOf = (id: string) =>
          new Set(
            state.friendships
              .filter(
                (f) =>
                  f.status === "accepted" &&
                  (f.user_a_id === id || f.user_b_id === id),
              )
              .map((f) => (f.user_a_id === id ? f.user_b_id : f.user_a_id)),
          );
        const theirs = friendsOf(y);
        return [...friendsOf(x)].some((id) => theirs.has(id));
      },
    },

    blocks: {
      async listBy(blockerId) {
        return state.blocks
          .filter((b) => b.blocker_id === blockerId)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map((b) => ({
            created_at: b.created_at,
            blocked: state.profiles.find((p) => p.id === b.blocked_id) ?? null,
          }));
      },
      async add(blockerId, blockedId) {
        if (
          !state.blocks.some(
            (b) => b.blocker_id === blockerId && b.blocked_id === blockedId,
          )
        ) {
          state.blocks.push({
            blocker_id: blockerId,
            blocked_id: blockedId,
            created_at: now(),
          });
        }
      },
      async remove(blockerId, blockedId) {
        state.blocks = state.blocks.filter(
          (b) => !(b.blocker_id === blockerId && b.blocked_id === blockedId),
        );
      },
      async has(blockerId, blockedId) {
        return state.blocks.some(
          (b) => b.blocker_id === blockerId && b.blocked_id === blockedId,
        );
      },
      async between(x, y) {
        return state.blocks.some(
          (b) =>
            (b.blocker_id === x && b.blocked_id === y) ||
            (b.blocker_id === y && b.blocked_id === x),
        );
      },
      async hiddenFrom(userId) {
        return new Set(
          state.blocks.flatMap((b) =>
            b.blocker_id === userId
              ? [b.blocked_id]
              : b.blocked_id === userId
                ? [b.blocker_id]
                : [],
          ),
        );
      },
    },

    notifications: {
      async listForUser(userId, archived, from, to, without) {
        const rows = state.notifications
          .filter(
            (n) =>
              n.user_id === userId &&
              archived === (n.archived_at !== null) &&
              !without?.has(n.actor_id ?? ""),
          )
          .sort(
            (a, b) =>
              Date.parse(b.created_at) - Date.parse(a.created_at) ||
              b.id - a.id,
          )
          .map(withActor);
        return { rows: rows.slice(from, to + 1), total: rows.length };
      },
      async countUnread(userId, without) {
        return state.notifications.filter(
          (n) =>
            n.user_id === userId &&
            n.read_at === null &&
            n.archived_at === null &&
            !without?.has(n.actor_id ?? ""),
        ).length;
      },
      async countUnseen(userId, since, without) {
        return state.notifications.filter(
          (n) =>
            n.user_id === userId &&
            n.read_at === null &&
            n.archived_at === null &&
            !without?.has(n.actor_id ?? "") &&
            (since === null || n.created_at > since),
        ).length;
      },
      async bellOwner(userId) {
        return {
          seenAt: state.notificationsSeenAt.get(userId) ?? null,
          timezone:
            state.profiles.find((p) => p.id === userId)?.timezone ?? null,
        };
      },
      async unreadForRows(userId, without) {
        return state.notifications
          .filter(
            (n) =>
              n.user_id === userId &&
              n.read_at === null &&
              n.archived_at === null &&
              !without?.has(n.actor_id ?? ""),
          )
          .map((n) => ({
            id: n.id,
            kind: n.kind,
            created_at: n.created_at,
            actor_id: n.actor_id,
            thread_id:
              (n.data as { threadId?: number } | null)?.threadId ?? null,
            reason: (n.data as { reason?: string } | null)?.reason ?? null,
          }));
      },
      async markSeen(userId) {
        state.notificationsSeenAt.set(userId, new Date().toISOString());
      },
      async findById(id) {
        return state.notifications.find((n) => n.id === id) ?? null;
      },
      async update(id, patch) {
        const row = state.notifications.find((n) => n.id === id);
        if (!row) throw new Error("notification not found");
        Object.assign(row, patch);
        return withActor(row);
      },
      async raise({
        userId,
        kind,
        actorId = null,
        data = {},
        dedupeKey = null,
      }) {
        const existing =
          dedupeKey === null
            ? undefined
            : state.notifications.find(
                (n) => n.user_id === userId && n.dedupe_key === dedupeKey,
              );

        if (existing) {
          Object.assign(existing, {
            actor_id: actorId,
            data,
            read_at: null,
            archived_at: null,
            created_at: now(),
          });
          return;
        }

        state.notifications.push({
          id: nextNotificationId++,
          user_id: userId,
          kind,
          actor_id: actorId,
          data,
          dedupe_key: dedupeKey,
          read_at: null,
          archived_at: null,
          created_at: now(),
        });
      },
      async holdersOf(dedupeKey) {
        return state.notifications
          .filter((n) => n.dedupe_key === dedupeKey)
          .map((n) => n.user_id);
      },
      async raiseOnce(drafts) {
        const added: typeof drafts = [];
        for (const d of drafts) {
          const key = d.dedupeKey ?? null;
          if (
            key !== null &&
            state.notifications.some(
              (n) => n.user_id === d.userId && n.dedupe_key === key,
            )
          )
            continue;
          state.notifications.push({
            id: nextNotificationId++,
            user_id: d.userId,
            kind: d.kind,
            actor_id: d.actorId ?? null,
            data: d.data ?? {},
            dedupe_key: key,
            read_at: null,
            archived_at: null,
            created_at: now(),
          });
          added.push(d);
        }
        return added;
      },
      async bumpFollowedThread(userId, dedupeKey, data) {
        const existing = state.notifications.find(
          (n) => n.user_id === userId && n.dedupe_key === dedupeKey,
        );
        if (!existing) {
          state.notifications.push({
            id: nextNotificationId++,
            user_id: userId,
            kind: "community_thread_activity",
            actor_id: null,
            data: { ...data, count: 1 },
            dedupe_key: dedupeKey,
            read_at: null,
            archived_at: null,
            created_at: new Date().toISOString(),
          });
          return 1;
        }
        const unread = !existing.read_at && !existing.archived_at;
        Object.assign(existing, {
          data: {
            ...data,
            count: unread ? Number(existing.data.count ?? 0) + 1 : 1,
          },
          read_at: null,
          archived_at: null,
          created_at: new Date().toISOString(),
        });
        return Number(existing.data.count);
      },
      async bumpGiveawayFriends(userId, eventId, username, data) {
        const unread = state.notifications.find(
          (n) =>
            n.user_id === userId &&
            n.kind === "giveaway_friends" &&
            n.data.eventId === eventId &&
            !n.read_at &&
            !n.archived_at,
        );
        const count = Number(unread?.data.count ?? 0) + 1;
        const names = [
          username,
          ...((unread?.data.names as string[] | undefined) ?? []),
        ].slice(0, 3);
        const next = { ...data, eventId, count, names };
        if (unread) unread.data = next;
        else {
          state.notifications.push({
            id: nextNotificationId++,
            user_id: userId,
            kind: "giveaway_friends",
            actor_id: null,
            data: next,
            dedupe_key: null,
            read_at: null,
            archived_at: null,
            created_at: new Date().toISOString(),
          });
        }
        return count;
      },
      async raiseMilestone(userId, kind, dedupeKey, milestone, data) {
        const existing = state.notifications.find(
          (n) => n.user_id === userId && n.dedupe_key === dedupeKey,
        );
        if (existing) {
          if (Number(existing.data.milestone ?? 0) >= milestone) return;
          Object.assign(existing, {
            data: { ...data, milestone },
            read_at: null,
            archived_at: null,
            created_at: new Date().toISOString(),
          });
          return;
        }
        state.notifications.push({
          id: nextNotificationId++,
          user_id: userId,
          kind,
          actor_id: null,
          data: { ...data, milestone },
          dedupe_key: dedupeKey,
          read_at: null,
          archived_at: null,
          created_at: new Date().toISOString(),
        });
      },
      async removeByKey(dedupeKey) {
        state.notifications = state.notifications.filter(
          (n) => n.dedupe_key !== dedupeKey,
        );
      },
      async updateMany(userId, ids, patch, keepRequestsFrom) {
        for (const n of state.notifications) {
          if (
            n.user_id === userId &&
            ids.includes(n.id) &&
            !keptRequest(n, keepRequestsFrom)
          ) {
            Object.assign(n, patch);
          }
        }
      },
      async markAllRead(userId, keepRequestsFrom, ids) {
        for (const n of state.notifications) {
          if (
            n.user_id === userId &&
            n.archived_at === null &&
            (!ids || ids.includes(n.id)) &&
            !keptRequest(n, keepRequestsFrom)
          ) {
            n.read_at ??= now();
          }
        }
      },
      async archiveAllRead(userId, keepRequestsFrom) {
        for (const n of state.notifications) {
          if (
            n.user_id === userId &&
            n.read_at !== null &&
            n.archived_at === null &&
            !keptRequest(n, keepRequestsFrom)
          ) {
            n.archived_at = now();
          }
        }
      },
      async unreadRequestActors(userId) {
        return state.notifications
          .filter(
            (n) =>
              n.user_id === userId &&
              n.kind === "friend_request" &&
              n.read_at === null &&
              n.archived_at === null &&
              n.actor_id !== null,
          )
          .map((n) => n.actor_id!);
      },
      async markReadByKey(userId, dedupeKey) {
        for (const n of state.notifications) {
          if (n.user_id === userId && n.dedupe_key === dedupeKey) {
            n.read_at ??= now();
          }
        }
      },
    },

    platforms: {
      async list() {
        return [...state.platforms].sort((a, b) => a.sort_order - b.sort_order);
      },
      async listSystems() {
        return [...state.platformSystems].sort(
          (a, b) => a.sort_order - b.sort_order,
        );
      },
    },

    community: createInMemoryCommunity(state),
    lists: createInMemoryLists(state),
    chests: {
      async last(userId) {
        const mine = state.dailyChests
          .filter((c) => c.user_id === userId)
          .sort((a, b) => b.day.localeCompare(a.day));
        const top = mine[0];
        return top
          ? { day: top.day, step: top.step, tokens: top.tokens }
          : null;
      },
      // As open_daily_chest: one a day, paid once.
      async open(userId, chest) {
        const had = state.dailyChests.find(
          (c) => c.user_id === userId && c.day === chest.day,
        );
        if (had) {
          return {
            day: had.day,
            step: had.step,
            tokens: had.tokens,
            fresh: false,
          };
        }
        state.dailyChests.push({ user_id: userId, ...chest });
        state.tokenEvents.push({
          user_id: userId,
          source: "chest",
          key: `chest:${chest.day}`,
          amount: chest.tokens,
        });
        return { ...chest, fresh: true };
      },
    },
    gaming25: createInMemoryGaming25(state),
    wrapped: createInMemoryWrapped(state),
    events: createInMemoryEvents(state),
    awards: createInMemoryAwards(state),
    showcase: createInMemoryShowcase(state),
    giveaway: createInMemoryGiveaway(state),
    progress: createInMemoryProgress(state),
    email: createInMemoryEmailRepo(state),
    push: {
      async save(userId, target) {
        state.pushSubscriptions = state.pushSubscriptions.filter(
          (p) => p.endpoint !== target.endpoint,
        );
        state.pushSubscriptions.push({ userId, ...target, createdAt: now() });
      },
      async remove(userId, endpoint) {
        state.pushSubscriptions = state.pushSubscriptions.filter(
          (p) => !(p.userId === userId && p.endpoint === endpoint),
        );
      },
      async forUser(userId) {
        return state.pushSubscriptions
          .filter((p) => p.userId === userId)
          .map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth }));
      },
      async forget(endpoint) {
        state.pushSubscriptions = state.pushSubscriptions.filter(
          (p) => p.endpoint !== endpoint,
        );
      },
    },
    favourites: {
      async listIds(userId) {
        return state.favouriteGames
          .filter((f) => f.user_id === userId)
          .sort((a, b) => a.position - b.position)
          .map((f) => f.game_id);
      },
      async set(userId, gameIds) {
        state.favouriteGames = [
          ...state.favouriteGames.filter((f) => f.user_id !== userId),
          ...gameIds.map((game_id, position) => ({
            user_id: userId,
            game_id,
            position,
          })),
        ];
      },
    },
    gameEvents: createInMemoryGameEvents(state),
    admin: createInMemoryAdmin(state),

    genres: {
      async list() {
        return [...state.genres].sort((a, b) => a.name.localeCompare(b.name));
      },
    },
  };

  /* Emulates what Postgres does on delete. Every FK pointing at profiles is
     ON DELETE CASCADE, so removing the user takes their logs, reviews and
     friendships with it — a fake that only dropped the profile would let a
     broken cascade pass the tests. */
  const authAdmin: AuthAdmin = {
    async getEmail(userId) {
      return state.profiles.some((p) => p.id === userId)
        ? `${userId}@example.test`
        : null;
    },
    async deleteUser(userId) {
      state.profiles = state.profiles.filter((p) => p.id !== userId);
      state.gameLogs = state.gameLogs.filter((l) => l.user_id !== userId);
      state.reviews = state.reviews.filter((r) => r.user_id !== userId);
      state.friendships = state.friendships.filter(
        (f) => f.user_a_id !== userId && f.user_b_id !== userId,
      );
      state.notifications = state.notifications.filter(
        (n) => n.user_id !== userId && n.actor_id !== userId,
      );
      // Community authorship is SET NULL, so the conversation outlives them.
      for (const t of state.communityThreads) {
        if (t.author_id === userId) t.author_id = null;
      }
      for (const m of state.communityMessages) {
        if (m.author_id === userId) m.author_id = null;
      }
      state.communityVotes = state.communityVotes.filter(
        (v) => v.user_id !== userId,
      );
      state.reviewVotes = state.reviewVotes.filter((v) => v.user_id !== userId);
      state.gameRequests = state.gameRequests.filter(
        (r) => r.user_id !== userId,
      );
      state.favouriteGames = state.favouriteGames.filter(
        (f) => f.user_id !== userId,
      );
      state.wishlistRanks = state.wishlistRanks.filter(
        (r) => r.user_id !== userId,
      );
      const theirLists = new Set(
        state.gameLists.filter((l) => l.user_id === userId).map((l) => l.id),
      );
      state.gameLists = state.gameLists.filter((l) => l.user_id !== userId);
      state.gameListItems = state.gameListItems.filter(
        (i) => !theirLists.has(i.list_id),
      );
      state.gameListVotes = state.gameListVotes.filter(
        (v) => v.user_id !== userId && !theirLists.has(v.list_id),
      );
      // Their grid, its picks, its loves, and the loves they gave.
      state.gaming25s = state.gaming25s.filter((g) => g.user_id !== userId);
      state.gaming25Plays = state.gaming25Plays.filter(
        (p) => p.user_id !== userId,
      );
      state.gaming25Picks = state.gaming25Picks.filter(
        (p) => p.user_id !== userId,
      );
      state.gaming25Loves = state.gaming25Loves.filter(
        (l) => l.user_id !== userId && l.owner_id !== userId,
      );
      state.awardPicks = state.awardPicks.filter((p) => p.user_id !== userId);
      state.showcaseHype = state.showcaseHype.filter(
        (h) => h.user_id !== userId,
      );
      // What they won stays, without who won it.
      state.giveaway.exclusions = state.giveaway.exclusions.filter(
        (x) => x.user_id !== userId,
      );
      for (const w of state.giveaway.winners) {
        if (w.user_id === userId) w.user_id = null;
      }
      // Their ledgers, badges and what they bought go with them.
      state.xpEvents = state.xpEvents.filter((e) => e.user_id !== userId);
      state.tokenEvents = state.tokenEvents.filter((e) => e.user_id !== userId);
      state.dailyChests = state.dailyChests.filter((c) => c.user_id !== userId);
      state.userBadges = state.userBadges.filter((b) => b.user_id !== userId);
      state.userItems = state.userItems.filter((i) => i.user_id !== userId);
      for (const p of state.profiles) {
        if (p.referred_by === userId) p.referred_by = null;
      }
    },
  };

  /* Records what was stored so a test can assert the bytes reached it, and
     hands back a URL shaped like the real one. */
  const avatars: AvatarStore = {
    async put(userId, bytes) {
      state.avatars.set(userId, bytes);
      return `https://test.supabase.co/storage/v1/object/public/avatars/${userId}/avatar.webp?v=1`;
    },
    async remove(userId) {
      state.avatars.delete(userId);
    },
  };

  const IMAGE_PREFIX =
    "https://test.supabase.co/storage/v1/object/public/community-images/";
  let nextImage = 1;
  const communityImages: CommunityImageStore = {
    async put(userId, bytes) {
      const url = `${IMAGE_PREFIX}${userId}/${nextImage++}.webp`;
      state.communityImages.set(url, {
        bytes,
        createdAt: new Date().toISOString(),
      });
      return url;
    },
    ownerOf(url) {
      return storedImageOwner(IMAGE_PREFIX, url);
    },
    async listUploads(userId) {
      return [...state.communityImages.entries()]
        .filter(([url]) => url.startsWith(`${IMAGE_PREFIX}${userId}/`))
        .map(([url, { createdAt }]) => ({ url, createdAt }));
    },
    async remove(urls) {
      for (const url of urls) state.communityImages.delete(url);
    },
  };

  const eventImages: EventImageStore = {
    async put(nomineeId, bytes) {
      state.eventImages.set(nomineeId, bytes);
      return `https://test.supabase.co/storage/v1/object/public/event-images/nominees/${nomineeId}.webp?v=1`;
    },
    async remove(nomineeId) {
      state.eventImages.delete(nomineeId);
    },
  };

  return { repos, state, authAdmin, avatars, communityImages, eventImages };
};
