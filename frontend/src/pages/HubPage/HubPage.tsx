import { Link, useParams, useSearchParams } from "react-router-dom";
import {
    hubFilters,
    hubPath,
    hubTrail,
    hubWords,
    isHubYear,
    mostPlayedHeading,
    type Game,
    type GameSort,
    type Hub,
} from "@playrates/shared";
import {
    useGame,
    useGameRelated,
    useGames,
    useGenres,
    usePlatforms,
} from "../../hooks/queries/useGames";
import { isNotFound } from "../../api";
import { usePagination } from "../../hooks/usePagination";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useWindowSize } from "../../hooks/useWindowSize";
import GameTile from "../../components/game/GameTile";
import { useTileActions } from "../../components/game/useTileActions";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import { TileSkeleton } from "../../components/ui/Skeleton";
import EmptyPlate from "../../components/ui/EmptyPlate";
import LoadFailed from "../../components/ui/LoadFailed";
import { buttonClass } from "../../components/ui/buttonClass";
import PageBackdrop, {
    TALL_BACKDROP_OFFSET,
} from "../../components/layout/PageBackdrop";
import NotFoundPage from "../NotFoundPage";
import { popularOfYear } from "../../lib/popularOfYear";
import { cn } from "../../lib/cn";
import { getLibraryGamesPerPage } from "../LibraryPage/lib/gamesPerPage";
import { libraryFoot } from "../LibraryPage/lib/libraryFoot";
import { logMeta } from "../LibraryPage/lib/logMeta";

type Kind = Hub["kind"];

const GRID =
    "grid grid-cols-3 gap-x-4 gap-y-5 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7";

type Failed = { kind: "failed"; retry: () => unknown };

const waitingOn = (query: {
    isError: boolean;
    refetch: () => unknown;
}): Failed | undefined =>
    query.isError ? { kind: "failed", retry: query.refetch } : undefined;

/**
 * Which hub the address names, once the names it needs have loaded:
 * undefined while they load, null for one the site doesn't have, and a way
 * to ask again where they didn't.
 */
const useHub = (kind: Kind): Hub | Failed | null | undefined => {
    const params = useParams();
    const genreList = useGenres();
    const genres = genreList.data;
    const platformList = usePlatforms();
    const platforms = platformList.data;
    const gameId = Number(params.gameID);
    const {
        data: game,
        error,
        refetch,
    } = useGame(
        kind === "similar" && Number.isInteger(gameId) ? gameId : undefined
    );

    switch (kind) {
        case "year": {
            const year = Number(params.year);
            return isHubYear(year) ? { kind, year } : null;
        }
        case "upcoming":
            return { kind };
        case "genre": {
            if (!genres) return waitingOn(genreList);
            const genre = genres.find((g) => g.slug === params.slug);
            return genre ? { kind, slug: genre.slug, name: genre.name } : null;
        }
        case "platform": {
            if (!platforms) return waitingOn(platformList);
            const platform = platforms.find((p) => p.slug === params.slug);
            return platform
                ? { kind, slug: platform.slug, name: platform.displayName }
                : null;
        }
        case "similar":
            if (isNotFound(error) || !Number.isInteger(gameId)) return null;
            return game
                ? { kind, gameId: game.id, title: game.title }
                : waitingOn({ isError: !!error, refetch });
    }
};

/** A year's best links to the years either side of it. */
const YearSteps = ({ year }: { year: number }) => {
    const steps = [year - 1, year + 1].filter((y) => isHubYear(y));
    return (
        <nav aria-label="Other years" className="flex flex-wrap gap-2">
            {steps.map((y) => (
                <Link
                    key={y}
                    to={hubPath({ kind: "year", year: y })}
                    className={buttonClass("secondary", "", "sm")}
                >
                    {y < year ? `← ${y}` : `${y} →`}
                </Link>
            ))}
        </nav>
    );
};

const Grid = ({ games, sort }: { games: Game[]; sort: GameSort }) => {
    const { data: platforms } = usePlatforms();
    const { actionsFor, statusFor, logFor } = useTileActions();
    return (
        <div className={GRID}>
            {games.map((game) => {
                const log = logFor(game.id);
                const foot = libraryFoot(game, sort, log);
                return (
                    <GameTile
                        key={game.id}
                        gameId={game.id}
                        title={game.title}
                        coverUrl={game.coverUrl}
                        platformSlugs={game.platforms}
                        platforms={platforms ?? []}
                        rating={foot.rating}
                        ratingIsAverage={foot.average}
                        footValue={foot.value}
                        status={statusFor(game)}
                        meta={logMeta(log)}
                        actions={actionsFor(game)}
                        narrowFoot
                    />
                );
            })}
        </div>
    );
};

/** A slice of the library, a page at a time. */
const SliceGames = ({ hub }: { hub: Exclude<Hub, { kind: "similar" }> }) => {
    const { width } = useWindowSize();
    const perPage = getLibraryGamesPerPage(width);
    const [params, setParams] = useSearchParams();
    const page = Math.max(1, Number(params.get("page")) || 1);
    const filters = hubFilters(hub);
    const { data, isLoading, isError, refetch } = useGames({
        ...filters,
        page,
        limit: perPage,
    });
    const pagination = usePagination({
        total: data?.meta.total ?? 0,
        perPage,
        page,
        onPageChange: (next) =>
            setParams((current) => {
                current.set("page", String(next));
                return current;
            }),
    });

    if (isLoading) {
        return (
            <div className={GRID}>
                {Array.from({ length: perPage }, (_, i) => (
                    <TileSkeleton key={i} />
                ))}
            </div>
        );
    }
    if (isError && !data)
        return (
            <LoadFailed
                title="These games didn’t load"
                onRetry={() => void refetch()}
            />
        );
    if (!data || data.data.length === 0) {
        return (
            <EmptyPlate
                title="Nothing here yet"
                body="Browse the library for everything else."
            />
        );
    }
    return (
        <>
            <Grid games={data.data} sort={filters.sort} />
            <div className="flex justify-end border-t border-subtle pt-5">
                <Pagination pagination={pagination} />
            </div>
        </>
    );
};

const SimilarGames = ({ gameId }: { gameId: number }) => {
    const { data, isLoading, isError, refetch } = useGameRelated(gameId);
    if (isLoading) {
        return (
            <div className={GRID}>
                {Array.from({ length: 8 }, (_, i) => (
                    <TileSkeleton key={i} />
                ))}
            </div>
        );
    }
    if (isError && !data)
        return (
            <LoadFailed
                title="These games didn’t load"
                onRetry={() => void refetch()}
            />
        );
    if (!data || data.similar.length === 0) {
        return (
            <EmptyPlate
                title="Nothing here yet"
                body="Browse the library for everything else."
            />
        );
    }
    return <Grid games={data.similar} sort="logged" />;
};

/** A year's most played, a row under its best: the games most will know
 *  it by, which a ranking by the critics can leave a page or two down. */
const MostPlayed = ({ year }: { year: number }) => {
    const { data } = useGames(popularOfYear(year));
    if (!data || data.data.length === 0) return null;
    return (
        <section aria-labelledby="most-played" className="flex flex-col gap-3">
            <h2
                id="most-played"
                className="font-display text-section text-content"
            >
                {mostPlayedHeading(year)}
            </h2>
            <Grid games={data.data} sort="logged" />
        </section>
    );
};

/** The head for a slice of the library, naming the first games it lists
 *  as the server's does. */
const SliceMeta = ({ hub }: { hub: Exclude<Hub, { kind: "similar" }> }) => {
    const { data } = useGames({ ...hubFilters(hub), page: 1, limit: 3 });
    const words = hubWords(
        hub,
        data?.data.map((game) => game.title)
    );
    usePageMeta({ title: words.title, description: words.description });
    return null;
};

const PlainMeta = ({ hub }: { hub: Hub | undefined }) => {
    const words = hub ? hubWords(hub) : null;
    usePageMeta({
        title: words?.title ?? null,
        description: words?.description ?? null,
    });
    return null;
};

/** A year's page behind the art of its most played game, the one most
 *  will know it by. */
const YearBackdrop = ({ year }: { year: number }) => {
    const { data } = useGames(popularOfYear(year));
    const art = data?.data.find((game) => game.artworkUrl)?.artworkUrl;
    return <PageBackdrop url={art ?? null} />;
};

/**
 * A page of games chosen one way: a year's best, a genre, a platform,
 * what's coming, games like one game. The words come from shared, so the
 * head the server sends says the same as this.
 */
const HubPage = ({ kind }: { kind: Kind }) => {
    const hub = useHub(kind);
    if (hub === null) return <NotFoundPage />;
    if (hub?.kind === "failed")
        return (
            <LoadFailed
                title="These games didn’t load"
                onRetry={() => void hub.retry()}
            />
        );
    const words = hub ? hubWords(hub) : null;

    return (
        <section
            className={cn(
                "flex flex-col gap-6",
                hub?.kind === "year" && TALL_BACKDROP_OFFSET
            )}
        >
            {hub && hub.kind !== "similar" ? (
                <SliceMeta hub={hub} />
            ) : (
                <PlainMeta hub={hub} />
            )}
            {hub?.kind === "year" && <YearBackdrop year={hub.year} />}
            <PageHeader
                title={words?.heading ?? ""}
                note={words?.lead}
                trail={hub ? hubTrail(hub) : undefined}
                actions={
                    hub?.kind === "year" ? (
                        <YearSteps year={hub.year} />
                    ) : undefined
                }
            />
            {words?.intro && (
                <p className="max-w-[65ch] text-body-sm text-content-secondary">
                    {words.intro}
                </p>
            )}
            {hub &&
                (hub.kind === "similar" ? (
                    <SimilarGames gameId={hub.gameId} />
                ) : (
                    <SliceGames hub={hub} />
                ))}
            {hub?.kind === "year" && <MostPlayed year={hub.year} />}
        </section>
    );
};

export default HubPage;
