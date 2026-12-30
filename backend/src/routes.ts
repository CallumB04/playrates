import { createShareRouter } from "./modules/share/share.routes.js";
import { createPagesService } from "./modules/pages/pages.service.js";
import { Router, type RequestHandler } from "express";
import type { Repositories } from "./repositories.js";
import type { AuthAdmin } from "./config/authAdmin.js";
import type { AvatarStore } from "./config/avatarStore.js";
import type { EventImageStore } from "./config/eventImageStore.js";
import type { CommunityImageStore } from "./config/communityImageStore.js";
import type { GamesProvider } from "./providers/games/GamesProvider.js";
import { createFavouritesService } from "./modules/favourites/favourites.service.js";
import {
  createMyFavouritesRouter,
  createUserFavouritesRouter,
} from "./modules/favourites/favourites.routes.js";
import { createProgressService } from "./modules/progress/progress.service.js";
import {
  createMyProgressRouter,
  createProgressRouter,
  createReferralsRouter,
  createShopRouter,
} from "./modules/progress/progress.routes.js";
import { createGaming25Service } from "./modules/gaming25/gaming25.service.js";
import {
  createGaming25Router,
  createMyGaming25Router,
  createUserGaming25Router,
} from "./modules/gaming25/gaming25.routes.js";
import { createWrappedService } from "./modules/wrapped/wrapped.service.js";
import { createWrappedReady } from "./modules/wrapped/wrapped.ready.js";
import { afterLogging } from "./modules/wrapped/afterLogging.js";
import { createAdminWrappedRouter } from "./modules/wrapped/wrapped.admin.routes.js";
import {
  createMyWrappedRouter,
  createUserWrappedRouter,
  createWrappedRouter,
} from "./modules/wrapped/wrapped.routes.js";
import { createProfilesService } from "./modules/profiles/profiles.service.js";
import { createProfilesRouter } from "./modules/profiles/profiles.routes.js";
import { createProfileGate } from "./modules/profiles/profileGate.js";
import { toProfileVisibility } from "./modules/profiles/profiles.mapper.js";
import { createListsService } from "./modules/lists/lists.service.js";
import { createChestsService } from "./modules/chests/chests.service.js";
import { createMyChestRouter } from "./modules/chests/chests.routes.js";
import {
  createGameListsRouter,
  createListsRouter,
  createMyListsRouter,
  createUserListsRouter,
} from "./modules/lists/lists.routes.js";
import { createGamesService } from "./modules/games/games.service.js";
import { createGamesRouter } from "./modules/games/games.routes.js";
import { createArtTones } from "./modules/games/artTone.js";
import { createCronRouter } from "./modules/games/cron.routes.js";
import { env } from "./config/env.js";
import { createGameLogsService } from "./modules/game-logs/gameLogs.service.js";
import {
  createMyGameLogsRouter,
  createMyLogsRouter,
  createMyShelfRouter,
  createUserGameLogsRouter,
  createUserLogsRouter,
  createUserShelfRouter,
  createUserWishlistRouter,
  createMyWishlistRouter,
  createUserStatsRouter,
} from "./modules/game-logs/gameLogs.routes.js";
import { createReviewsService } from "./modules/reviews/reviews.service.js";
import {
  createGameReviewsRouter,
  createReviewsFeedRouter,
  createMyReviewsRouter,
  createUserReviewsRouter,
} from "./modules/reviews/reviews.routes.js";
import { createFriendsService } from "./modules/friends/friends.service.js";
import {
  createGameFansRouter,
  createMyBlocksRouter,
  createMyFriendsRouter,
  createUserFriendsRouter,
} from "./modules/friends/friends.routes.js";
import { createNotificationsService } from "./modules/notifications/notifications.service.js";
import { createMyNotificationsRouter } from "./modules/notifications/notifications.routes.js";
import { createCommunityService } from "./modules/community/community.service.js";
import { createCommunityRouter } from "./modules/community/community.routes.js";
import { createGameRequestsService } from "./modules/gameRequests/gameRequests.service.js";
import {
  createAdminGameRequestsRouter,
  createGameRequestsRouter,
} from "./modules/gameRequests/gameRequests.routes.js";
import { createPlatformsRouter } from "./modules/platforms/platforms.js";
import { createGenresRouter } from "./modules/genres/genres.js";
import { createStatsRouter } from "./modules/stats/stats.js";
import { createAdminService } from "./modules/admin/admin.service.js";
import { createAdminRouter } from "./modules/admin/admin.routes.js";
import { createClientErrorsRouter } from "./modules/admin/clientErrors.routes.js";
import { requireAdmin } from "./middleware/requireAdmin.js";
import { createReportsService } from "./modules/reports/reports.service.js";
import {
  createAdminReportsRouter,
  createReportsRouter,
} from "./modules/reports/reports.routes.js";
import { createFeedbackService } from "./modules/feedback/feedback.service.js";
import {
  createAdminFeedbackRouter,
  createFeedbackRouter,
} from "./modules/feedback/feedback.routes.js";
import { createFeatureUsesService } from "./modules/featureUses/featureUses.service.js";
import { createFeatureUsesRouter } from "./modules/featureUses/featureUses.routes.js";
import { createGaming25Nudge } from "./modules/gaming25/gaming25.nudge.js";
import { createFollowUpsService } from "./modules/followUps/followUps.service.js";
import { createMyFollowUpsRouter } from "./modules/followUps/followUps.routes.js";
import { createFirstSteps } from "./modules/onboarding/onboarding.firstSteps.js";
import { createOnboardingService } from "./modules/onboarding/onboarding.service.js";
import {
  createMyOnboardingRouter,
  createOnboardingRouter,
} from "./modules/onboarding/onboarding.routes.js";
import { createWelcomeService } from "./modules/welcome/welcome.service.js";
import {
  createAdminOnboardingRouter,
  createAdminWelcomeRouter,
  createWelcomeRouter,
} from "./modules/welcome/welcome.routes.js";
import { createPatchNoteDraftsRouter } from "./modules/patchNoteDrafts/patchNoteDrafts.routes.js";
import type { EmailDeps } from "./config/email.js";
import type { PushSender } from "./config/push.js";
import { createPushService } from "./modules/push/push.service.js";
import {
  createMyPushRouter,
  createPushRouter,
} from "./modules/push/push.routes.js";
import { withPush } from "./modules/push/withPush.js";
import type { SteamClient } from "./providers/steam.js";
import { createSteamService } from "./modules/steam/steam.service.js";
import { createSteamRouter } from "./modules/steam/steam.routes.js";
import { createSheetImportService } from "./modules/sheetImport/sheetImport.service.js";
import { createSheetImportRouter } from "./modules/sheetImport/sheetImport.routes.js";
import { createPickNextService } from "./modules/pickNext/pickNext.service.js";
import { createPickNextRouter } from "./modules/pickNext/pickNext.routes.js";
import type { Logger } from "./lib/logger.js";
import type { Alerts } from "./modules/admin/alerts.js";
import { createEmailService } from "./modules/email/email.service.js";
import { createEmailRouter } from "./modules/email/email.routes.js";
import { withEmails } from "./modules/email/withEmails.js";
import { withBlocks } from "./modules/friends/withBlocks.js";
import {
  createAdminGiveawayRouter,
  createMyGiveawayRouter,
} from "./modules/events/giveaway/giveaway.routes.js";
import { buildEvents } from "./modules/events/buildEvents.js";
import {
  createAdminEventsRouter,
  createEventsRouter,
  createGameEventsRouter,
} from "./modules/events/events.routes.js";
import {
  createAdminAwardsRouter,
  createAwardsBoardRouter,
  createMyAwardsRouter,
} from "./modules/events/awards/awards.routes.js";
import {
  createAdminShowcaseRouter,
  createMyShowcaseRouter,
} from "./modules/events/showcase/showcase.routes.js";

interface Deps {
  repos: Repositories;
  provider: GamesProvider;
  /** Auth admin lives outside the repository bundle — it is not a table. */
  authAdmin: AuthAdmin;
  avatars: AvatarStore;
  communityImages: CommunityImageStore;
  eventImages: EventImageStore;
  email: EmailDeps;
  push: PushSender | null;
  steam: SteamClient | null;
  logger: Logger;
  alerts: Alerts;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}

export const buildRoutes = ({
  repos: baseRepos,
  provider,
  authAdmin,
  avatars,
  communityImages,
  eventImages,
  email,
  push: pushSender,
  steam,
  logger,
  alerts,
  requireAuth,
  optionalAuth,
}: Deps): Router => {
  const router = Router();

  const emails = createEmailService({
    repo: baseRepos.email,
    profiles: baseRepos.profiles,
    games: baseRepos.games,
    sender: email.sender,
    audience: email.audience,
    activity: email.activity,
    settings: email.settings,
    logger,
    defer: email.defer,
  });
  // Every service that raises a notification gets this one, so the ones
  // with an email send it without knowing.
  const push = createPushService({
    repo: baseRepos.push,
    sender: pushSender,
    profiles: baseRepos.profiles,
    adminIds: () => baseRepos.admin.adminIds(),
    logger,
    defer: email.defer,
  });
  const repos = {
    ...baseRepos,
    notifications: withBlocks(
      withPush(
        withEmails(baseRepos.notifications, emails.afterRaise),
        push.afterRaise,
      ),
      baseRepos.blocks,
    ),
  };

  const games = createGamesService(
    repos.games,
    provider,
    async (userId) => {
      const row = await repos.profiles.findById(userId);
      return { showSexualContent: row?.show_sexual_content ?? false };
    },
    repos.gameEvents,
  );
  // A profile background is a picture from a game its owner has logged.
  const backdrops = {
    backdrops: (gameId: number) => games.backdrops(gameId),
    hasLogged: async (userId: string, gameId: number) =>
      (await repos.gameLogs.listByUserAndGame(userId, gameId)).length > 0,
  };
  const profiles = createProfilesService(
    repos.profiles,
    authAdmin,
    avatars,
    repos.accountExport,
    {
      ...backdrops,
      owns: async (userId, url) =>
        (await repos.progress.ownedBackgrounds(userId)).some(
          (b) => b.url === url,
        ),
    },
    async (a, b) => (await repos.friends.find(a, b))?.status === "accepted",
    emails,
    push,
    repos.blocks,
    (userId) =>
      giveaway.welcomed(userId).catch((error: unknown) => {
        logger.error({ err: error }, "giveaway: a newcomer went untold");
      }),
  );
  const profileGate = createProfileGate(
    repos.profiles,
    repos.friends,
    repos.blocks,
  );
  const favourites = createFavouritesService(
    repos.favourites,
    repos.games,
    profileGate,
    repos.gameLogs,
  );
  // Reactions open with level and packs, which progress knows; asked at
  // request time, by when it exists.
  const reactionsFor = (userId: string) => progress.reactionsFor(userId);
  const chests = createChestsService(repos.chests, repos.profiles);
  const lists = createListsService(
    repos.lists,
    repos.games,
    repos.friends,
    repos.notifications,
    profileGate,
    reactionsFor,
    async (userId) =>
      toProfileVisibility(
        (await repos.profiles.findById(userId))?.profile_visibility,
      ),
    repos.blocks,
  );
  const gaming25 = createGaming25Service(
    repos.gaming25,
    repos.games,
    repos.profiles,
    repos.notifications,
    profileGate,
    repos.blocks,
  );
  const progress = createProgressService(
    repos.progress,
    repos.profiles,
    repos.friends,
    repos.lists,
    repos.notifications,
    backdrops,
    async (id) => (await repos.reviews.findById(id))?.user_id ?? null,
    repos.blocks,
    // Joining never fails over a giveaway: the usual word goes instead.
    (referrerId, username) =>
      giveaway.friendJoined(referrerId, username).catch((error: unknown) => {
        logger.error({ err: error }, "giveaway: a ticket went unsaid");
        return false;
      }),
  );
  const canSeeExplicit = async (viewerId?: string) =>
    viewerId
      ? ((await repos.profiles.findById(viewerId))?.show_sexual_content ??
        false)
      : false;
  const wrappedReady = createWrappedReady(
    repos.wrapped,
    repos.notifications,
    repos.admin,
    emails,
    repos.profiles,
    logger,
  );
  const gamesLogged = (userId: string) =>
    email.defer(wrappedReady.tellIfReady(userId));
  const gaming25Nudge = createGaming25Nudge(
    repos.gaming25,
    repos.notifications,
  );
  // One reader, so a picture on two pages is only fetched once.
  const readTones = createArtTones(repos.games, email.defer);
  const gameLogs = afterLogging(
    createGameLogsService(
      repos.gameLogs,
      repos.games,
      repos.reviews,
      profileGate,
      canSeeExplicit,
      (userId, gameId, logId) =>
        email.defer(gaming25Nudge(userId, gameId, logId)),
      readTones,
    ),
    ["create", "replace", "patch", "upsertOwn", "patchOwn"],
    gamesLogged,
  );
  const wrapped = createWrappedService(
    repos.wrapped,
    repos.profiles,
    profileGate,
    canSeeExplicit,
    repos.admin,
  );
  const reviews = createReviewsService(
    repos.reviews,
    repos.profiles,
    repos.games,
    repos.gameLogs,
    repos.notifications,
    profileGate,
    repos.friends,
    reactionsFor,
    repos.blocks,
  );
  const friends = createFriendsService(
    repos.friends,
    repos.profiles,
    repos.notifications,
    profileGate,
    repos.games,
    repos.blocks,
    readTones,
  );
  const notifications = createNotificationsService(
    repos.notifications,
    repos.friends,
    {
      canSee: async (userId) =>
        (await repos.profiles.findById(userId))?.show_sexual_content ?? false,
      threads: async (ids) =>
        new Set(
          (await Promise.all(ids.map((id) => repos.community.findThread(id))))
            .filter((t) => t?.game_has_sexual_content)
            .map((t) => t!.id),
        ),
      games: async (ids) =>
        new Set(
          (await repos.games.findByIds(ids))
            .filter((g) => g.has_sexual_content)
            .map((g) => g.id),
        ),
    },
    repos.blocks,
  );

  const community = createCommunityService(
    repos.community,
    repos.profiles,
    repos.games,
    communityImages,
    repos.notifications,
    profileGate,
    reactionsFor,
    repos.blocks,
    email.defer,
  );

  const reports = createReportsService({
    repo: repos.reports,
    community: repos.community,
    communityService: community,
    reviews: repos.reviews,
    profiles: repos.profiles,
    lists: repos.lists,
    avatars,
  });

  const feedback = createFeedbackService({
    repo: repos.feedback,
    profiles: repos.profiles,
    addresses: repos.email,
    notifications: repos.notifications,
    sent: push.afterFeedback,
  });

  const followUps = createFollowUpsService(
    repos.followUps,
    repos.notifications,
  );

  const welcome = createWelcomeService(repos.welcome);
  const onboarding = createOnboardingService(repos.onboarding, repos.games, {
    backdrops: backdrops.backdrops,
    owns: async (userId, url) =>
      (await repos.progress.ownedBackgrounds(userId)).some(
        (b) => b.url === url,
      ),
    grantFree: (userId) => repos.progress.grantBackgroundCredit(userId),
    buy: (userId, gameId, url) =>
      repos.progress.buyBackground(userId, gameId, url),
    wear: profiles.wearBackground,
  });
  const featureUses = createFeatureUsesService({
    repo: repos.featureUses,
    gate: profileGate,
    settings: repos.admin,
    logger,
  });

  const admin = createAdminService({
    repo: repos.admin,
    feedback: repos.feedback,
    games: repos.games,
    gamesService: games,
    notifications: repos.notifications,
    provider,
    emails,
    wrapped: repos.wrapped,
    emailOf: (userId) => authAdmin.getEmail(userId),
    logger,
  });

  const { events, awards, showcase, giveaway } = buildEvents(
    repos,
    eventImages,
    emails,
  );
  const gameRequests = createGameRequestsService(repos.gameRequests);

  // Under /api so the host's rewrites reach it; the root one does not.
  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // The one gate for the whole admin API: requireAdmin runs before every
  // route in the router, so a new admin route cannot skip it.
  router.use(
    "/admin",
    requireAuth,
    requireAdmin(repos.profiles),
    Router().use("/reports", createAdminReportsRouter({ service: reports })),
    Router().use("/feedback", createAdminFeedbackRouter({ service: feedback })),
    Router().use("/welcome", createAdminWelcomeRouter({ service: welcome })),
    Router().use(
      "/onboarding",
      createAdminOnboardingRouter({ service: welcome }),
    ),
    Router().use(
      "/patch-note-drafts",
      createPatchNoteDraftsRouter({
        repo: repos.patchNoteDrafts,
        post: community.postPatchNote,
      }),
    ),
    Router().use(
      "/game-requests",
      createAdminGameRequestsRouter({ service: gameRequests }),
    ),
    Router().use(
      "/events",
      createAdminEventsRouter({ service: events }),
      createAdminAwardsRouter({ awards, events }),
      createAdminShowcaseRouter({ showcase, events }),
      createAdminGiveawayRouter({ giveaway }),
    ),
    Router().use("/wrapped", createAdminWrappedRouter({ ready: wrappedReady })),
    createAdminRouter({ service: admin }),
  );

  router.use("/email", createEmailRouter({ service: emails }));
  router.use("/push", createPushRouter({ service: push }));
  router.use("/me/push", createMyPushRouter({ service: push, requireAuth }));
  router.use(
    "/me/welcome",
    createWelcomeRouter({ service: welcome, requireAuth }),
  );
  router.use("/onboarding", createOnboardingRouter({ service: onboarding }));
  router.use(
    "/me/follow-ups",
    createMyFollowUpsRouter({ service: followUps, requireAuth }),
  );
  router.use(
    "/me/onboarding",
    createMyOnboardingRouter({ service: onboarding, requireAuth }),
  );
  router.use(
    "/me/steam",
    createSteamRouter({
      service: afterLogging(
        createSteamService({
          client: steam,
          provider,
          games: repos.games,
          gameLogs: repos.gameLogs,
          gameEvents: repos.gameEvents,
          profiles: repos.profiles,
          imported: (userId, result) =>
            featureUses.imported(userId, "steam", result),
        }),
        ["import"],
        gamesLogged,
      ),
      requireAuth,
    }),
  );

  router.use(
    "/me/import/sheet",
    createSheetImportRouter({
      service: afterLogging(
        createSheetImportService({
          games: repos.games,
          gameLogs: repos.gameLogs,
          platforms: repos.platforms,
          profiles: repos.profiles,
          imported: (userId, result) =>
            featureUses.imported(userId, "spreadsheet", result),
        }),
        ["import"],
        gamesLogged,
      ),
      requireAuth,
    }),
  );

  router.use(
    "/me/uses",
    createFeatureUsesRouter({ service: featureUses, requireAuth }),
  );

  router.use(
    "/me/pick",
    createPickNextRouter({
      service: createPickNextService({
        gameLogs: repos.gameLogs,
        games: repos.games,
        lists: repos.lists,
        profiles: repos.profiles,
      }),
      requireAuth,
    }),
  );

  router.use(
    "/client-errors",
    createClientErrorsRouter({
      repo: repos.admin,
      optionalAuth,
      recorded: () => email.defer(alerts.errorRecorded("client")),
    }),
  );

  router.use(
    "/reports",
    createReportsRouter({ service: reports, requireAuth }),
  );

  router.use(
    "/feedback",
    createFeedbackRouter({ service: feedback, requireAuth }),
  );

  router.use(
    "/game-requests",
    createGameRequestsRouter({ service: gameRequests, requireAuth }),
  );

  router.use("/platforms", createPlatformsRouter(repos.platforms));
  router.use("/genres", createGenresRouter(repos.genres));
  router.use(
    "/stats",
    createStatsRouter(repos.profiles, repos.games, repos.gameLogs),
  );

  router.use(
    "/profiles",
    createProfilesRouter({ service: profiles, requireAuth, optionalAuth }),
  );

  // "me" routes are grouped so the acting user always comes from the token
  router.use(
    "/me/game-logs",
    createMyGameLogsRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/logs",
    createMyLogsRouter({
      service: gameLogs,
      reviews,
      requireAuth,
      optionalAuth,
    }),
  );
  router.use(
    "/me/wishlist",
    createMyWishlistRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/shelf",
    createMyShelfRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/reviews",
    createMyReviewsRouter({ service: reviews, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/favourites",
    createMyFavouritesRouter({
      service: favourites,
      requireAuth,
      optionalAuth,
    }),
  );
  router.use(
    "/me/chest",
    createMyChestRouter({ service: chests, requireAuth }),
  );
  router.use(
    "/me/lists",
    createMyListsRouter({ service: lists, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/gaming-25",
    createMyGaming25Router({ service: gaming25, requireAuth, optionalAuth }),
  );
  router.use(
    "/me",
    createMyProgressRouter({ service: progress, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/friends",
    createMyFriendsRouter({ service: friends, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/blocks",
    createMyBlocksRouter({ service: friends, requireAuth, optionalAuth }),
  );
  router.use(
    "/me/events",
    createMyAwardsRouter({ awards, requireAuth }),
    createMyShowcaseRouter({ showcase, requireAuth }),
    createMyGiveawayRouter({ giveaway, requireAuth }),
  );
  router.use(
    "/me/notifications",
    createMyNotificationsRouter({ service: notifications, requireAuth }),
  );

  // per-user public views, addressed by username
  router.use(
    "/users/:username/game-logs",
    createUserGameLogsRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/wishlist",
    createUserWishlistRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/shelf",
    createUserShelfRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/logs",
    createUserLogsRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/stats",
    createUserStatsRouter({ service: gameLogs, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/reviews",
    createUserReviewsRouter({ service: reviews, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/friends",
    createUserFriendsRouter({ service: friends, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/favourites",
    createUserFavouritesRouter({
      service: favourites,
      requireAuth,
      optionalAuth,
    }),
  );

  router.use(
    "/users/:username/lists",
    createUserListsRouter({ service: lists, requireAuth, optionalAuth }),
  );
  router.use(
    "/lists",
    createListsRouter({
      service: lists,
      profiles: repos.profiles,
      requireAuth,
      optionalAuth,
    }),
  );

  router.use(
    "/users/:username/gaming-25",
    createUserGaming25Router({ service: gaming25, requireAuth, optionalAuth }),
  );
  router.use(
    "/users/:username/wrapped",
    createUserWrappedRouter({ service: wrapped, optionalAuth }),
  );
  router.use(
    "/me/wrapped",
    createMyWrappedRouter({ service: wrapped, requireAuth }),
  );
  router.use(
    "/wrapped",
    createWrappedRouter({ service: wrapped, optionalAuth }),
  );
  router.use(
    "/progress",
    createProgressRouter({ service: progress, requireAuth, optionalAuth }),
  );
  router.use(
    "/shop",
    createShopRouter({ service: progress, requireAuth, optionalAuth }),
  );
  router.use(
    "/referrals",
    createReferralsRouter({ service: progress, requireAuth, optionalAuth }),
  );
  router.use(
    "/gaming-25",
    createGaming25Router({ service: gaming25, requireAuth, optionalAuth }),
  );
  router.use(
    "/share",
    createShareRouter({ service: createPagesService(repos) }),
  );

  router.use(
    "/community",
    createCommunityRouter({ service: community, requireAuth, optionalAuth }),
  );

  router.use(
    "/reviews",
    createReviewsFeedRouter({ service: reviews, requireAuth, optionalAuth }),
  );

  router.use(
    "/events",
    createEventsRouter({ service: events }),
    createAwardsBoardRouter({ awards, optionalAuth }),
  );

  router.use(
    "/games/:gameId/events",
    createGameEventsRouter({ service: events }),
  );
  router.use(
    "/games/:gameId/lists",
    createGameListsRouter({ service: lists, requireAuth, optionalAuth }),
  );
  router.use(
    "/games/:gameId/reviews",
    createGameReviewsRouter({ service: reviews, requireAuth, optionalAuth }),
  );
  router.use("/games", createGameFansRouter({ service: friends }));
  router.use(
    "/games",
    createGamesRouter({ service: games, requireAuth, optionalAuth }),
  );

  router.use(
    "/cron",
    createCronRouter({
      provider,
      repo: repos.games,
      progress,
      feedback,
      followUps,
      onboarding,
      firstSteps: createFirstSteps(repos.onboarding, repos.notifications),
      emails,
      giveaway,
      admin: repos.admin,
      alerts,
      secret: env().CRON_SECRET,
    }),
  );

  return router;
};
