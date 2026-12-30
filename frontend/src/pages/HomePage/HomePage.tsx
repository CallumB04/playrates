import { lazy, Suspense, useMemo } from "react";
import {
    formatLogCount,
    formatReleaseShort,
    releaseYear,
} from "../../lib/format";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import {
    useGames,
    useGenres,
    usePlatforms,
    useSiteStats,
} from "../../hooks/queries/useGames";
import { useMyShelf, useUserStats } from "../../hooks/queries/useGameLogs";
import { latestRun, logOnShelf, type GameLogWithGame } from "../../api";
import { useLogFlow } from "../../components/gamelog/useLogFlow";
import { useFriendActivity } from "../../hooks/queries/useFriends";
import { useRecentReviews } from "../../hooks/queries/useReviews";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useTileActions } from "../../components/game/useTileActions";
import SignedOutHero from "./components/SignedOutHero";
import HomeHero, { HeroSkeleton } from "./components/HomeHero";
import ShelfTiles, { ShelfTilesSkeleton } from "./components/ShelfTiles";
import YourYear from "./components/YourYear";
import { YEAR_LOGS } from "./lib/yearLogs";
import EventCard from "./components/EventCard";
import WrappedCard from "../../components/wrapped/LazyWrappedCard";
import Rail from "../../components/game/GameRail";
import GenreGrid from "./components/GenreGrid";
import FriendFeed from "./components/FriendFeed";
import ReviewFeed from "./components/ReviewFeed";
import CommunityTrending from "./components/CommunityTrending";
import { useTrendingThreads } from "../../hooks/queries/useCommunity";
import { useGiveaway } from "../../hooks/queries/useGiveaway";

const GiveawayCard = lazy(() => import("./components/GiveawayCard"));

const RAIL_SIZE = 24;

/** The last 90 days, so "new releases" excludes unreleased TBA titles. */
const releaseWindow = () => {
    const now = new Date();
    const from = new Date(now);
    from.setDate(from.getDate() - 90);
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    return { releasedAfter: iso(from), releasedBefore: iso(now) };
};

const HomePage = () => {
    /* No name of its own: the homepage keeps the site title. */
    usePageTitle();

    const { user, session, isLoading: authLoading } = useAuth();
    const { openSignup } = useAccountForm();
    const flow = useLogFlow();

    const { data: siteStats } = useSiteStats();
    const { data: platforms } = usePlatforms();
    const { data: genres, isLoading: genresLoading } = useGenres();

    const window = useMemo(releaseWindow, []);

    const { data: trending, isLoading: trendingLoading } = useGames({
        trending: true,
        limit: RAIL_SIZE,
        count: false,
    });
    const { data: popular, isLoading: popularLoading } = useGames({
        sort: "logged",
        limit: RAIL_SIZE,
        count: false,
    });
    const { data: fresh, isLoading: freshLoading } = useGames({
        sort: "released",
        limit: RAIL_SIZE,
        count: false,
        ...window,
    });
    const { data: acclaimed, isLoading: acclaimedLoading } = useGames({
        sort: "rating",
        limit: RAIL_SIZE,
        count: false,
    });

    const { data: activity, isLoading: activityLoading } = useFriendActivity(6);
    const { data: reviews, isLoading: reviewsLoading } = useRecentReviews(4);
    const { data: communityTrending, isLoading: communityLoading } =
        useTrendingThreads(3);
    const communityEmpty =
        !communityLoading && (communityTrending?.length ?? 0) === 0;

    // Enough to find the ones touched last: the shelf's own order is by
    // rating, which isn't what "now" means.
    const { data: playing, isPending: playingPending } = useMyShelf("playing", {
        limit: 48,
    });
    const { data: played } = useMyShelf("played", { limit: YEAR_LOGS });
    const { data: yearStats } = useUserStats(
        user?.username ?? "",
        new Date().getFullYear()
    );
    const { data: allTime } = useUserStats(user?.username ?? "");

    const onTheGo = useMemo(
        () =>
            [...(playing?.data ?? [])]
                .sort((a, b) =>
                    b.rollup.updatedAt.localeCompare(a.rollup.updatedAt)
                )
                .map((entry) => logOnShelf(entry, "playing"))
                .filter((log): log is GameLogWithGame => !!log),
        [playing]
    );

    // A game counts once in the year however many consoles it was played on.
    const yearLogs = useMemo(
        () => (played?.data ?? []).map(latestRun),
        [played]
    );

    // One button to press among the bands under the shelves: the highest's.
    const giveawayOn = !!useGiveaway().data;
    // Every cover on the page can be logged from where it sits.
    const { actionsFor, statusFor } = useTileActions();

    return (
        <div className="flex flex-col gap-11">
            {/* A session restores before its profile arrives: the signed-in
                outline holds the top until then, not the pitch for strangers. */}
            {user ? (
                <div className="flex flex-col gap-5 lg:gap-9">
                    <h1 className="sr-only">Home</h1>
                    <HomeHero
                        // A failed load falls back to empty rather than
                        // loading for ever.
                        playing={playingPending ? undefined : onTheGo}
                        backlog={allTime && (allTime.byStatus.backlog ?? 0)}
                        username={user.username}
                        onUpdateLog={(log) => flow.edit(log.gameId, log.id)}
                    />
                    <ShelfTiles
                        username={user.username}
                        shelves={allTime?.byStatus}
                    />
                    {/* Only while there's one on: each is gone with its
                        season. */}
                    <Suspense fallback={null}>
                        <GiveawayCard />
                    </Suspense>
                    <WrappedCard
                        username={user.username}
                        isOwner
                        band
                        quiet={giveawayOn}
                    />
                    <EventCard quiet={giveawayOn} />
                </div>
            ) : authLoading ? (
                session && (
                    <div className="flex flex-col gap-5 lg:gap-9">
                        <HeroSkeleton />
                        <ShelfTilesSkeleton />
                    </div>
                )
            ) : (
                <div className="flex flex-col gap-4 lg:gap-6">
                    <SignedOutHero
                        siteStats={siteStats}
                        covers={
                            trendingLoading ? undefined : (trending?.data ?? [])
                        }
                        onStart={openSignup}
                    />
                    <Suspense fallback={null}>
                        <GiveawayCard />
                    </Suspense>
                    <EventCard quiet={giveawayOn} />
                </div>
            )}

            <Rail
                title="Trending"
                games={trending?.data ?? []}
                platforms={platforms ?? []}
                isLoading={trendingLoading}
                actionsFor={actionsFor}
                statusFor={statusFor}
            />

            {user && <YourYear logs={yearLogs} stats={yearStats} />}

            {/* Second place is the most-seen spot after the top, so an empty
                community doesn't take it; its invitation moves down the page. */}
            {!communityEmpty && (
                <CommunityTrending
                    threads={communityTrending ?? []}
                    isLoading={communityLoading}
                />
            )}

            <Rail
                title="Most logged"
                games={popular?.data ?? []}
                platforms={platforms ?? []}
                isLoading={popularLoading}
                actionsFor={actionsFor}
                statusFor={statusFor}
                footValueFor={(game) =>
                    game.logCount > 0
                        ? formatLogCount(game.logCount)
                        : releaseYear(game.releaseDate)
                }
            />

            <Rail
                title="Highest rated"
                games={acclaimed?.data ?? []}
                platforms={platforms ?? []}
                isLoading={acclaimedLoading}
                actionsFor={actionsFor}
                statusFor={statusFor}
                ratingFor={(game) => game.avgRating ?? undefined}
                ratingsAreAverages
            />

            <ReviewFeed
                reviews={reviews?.data ?? []}
                isLoading={reviewsLoading}
            />

            {user && (
                <FriendFeed
                    items={activity?.data ?? []}
                    isLoading={activityLoading}
                    username={user.username}
                />
            )}

            {communityEmpty && (
                <CommunityTrending threads={[]} isLoading={false} />
            )}

            <GenreGrid genres={genresLoading ? undefined : (genres ?? [])} />

            <Rail
                title="New releases"
                games={fresh?.data ?? []}
                platforms={platforms ?? []}
                isLoading={freshLoading}
                actionsFor={actionsFor}
                statusFor={statusFor}
                footValueFor={(game) =>
                    formatReleaseShort(game.releaseDate, game.releasePrecision)
                }
            />
        </div>
    );
};

export default HomePage;
