import { useEffect, useMemo, useState } from "react";
import { GAME_PAGE_MAX, FIXED_PAGES } from "@playrates/shared";
import { useAuth } from "../../contexts/AuthContext";
import {
    useCatalogueReach,
    useGames,
    useGenres,
    usePlatforms,
    usePlatformSystems,
} from "../../hooks/queries/useGames";
import { useWindowSize } from "../../hooks/useWindowSize";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { usePagination } from "../../hooks/usePagination";
import { usePageMeta } from "../../hooks/usePageMeta";
import GameTile from "../../components/game/GameTile";
import { useHeldOrder } from "../../hooks/useHeldOrder";
import { useTileActions } from "../../components/game/useTileActions";
import Pagination, { PaginationSummary } from "../../components/ui/Pagination";
import { Skeleton, TileSkeleton } from "../../components/ui/Skeleton";
import PageHeader from "../../components/ui/PageHeader";
import EmptyPlate from "../../components/ui/EmptyPlate";
import LoadFailed from "../../components/ui/LoadFailed";
import LoadingSpinner from "../../components/LoadingSpinner";
import AskForGame from "../../components/game/AskForGame";
import LibraryFilters from "./components/LibraryFilters";
import { getLibraryGamesPerPage } from "./lib/gamesPerPage";
import { useLibraryQuery } from "./lib/useLibraryQuery";
import { logMeta } from "./lib/logMeta";
import { libraryFoot } from "./lib/libraryFoot";
import { formatCount, plural } from "../../lib/format";

const LibraryPage = () => {
    usePageMeta({
        title: "Library",
        // The server's words for the page, so the two agree.
        description: FIXED_PAGES["/library"]?.description,
    });

    const { user } = useAuth();
    const { width } = useWindowSize();
    const { query, setQuery } = useLibraryQuery();

    const { data: platforms } = usePlatforms();
    const { data: systems } = usePlatformSystems();
    const { data: genres } = useGenres();

    /* The input is local so typing is instant; the query trails it. */
    const [searchDraft, setSearchDraft] = useState(query.search);
    const debouncedSearch = useDebouncedValue(searchDraft, 300);

    /* The URL can change under the box: the masthead's search, or the back
       button. Take that term, or the box writes its old one back over it. */
    const [seenSearch, setSeenSearch] = useState(query.search);
    if (query.search !== seenSearch) {
        setSeenSearch(query.search);
        if (query.search !== debouncedSearch) setSearchDraft(query.search);
    }

    useEffect(() => {
        // Only once the box has settled, so a draft taken from the URL
        // isn't overruled by the term the debounce still holds.
        if (debouncedSearch !== searchDraft) return;
        if (debouncedSearch === query.search) return;
        // replace, so the back button doesn't walk every keystroke.
        setQuery({ search: debouncedSearch }, { replace: true });
    }, [debouncedSearch, searchDraft, query.search, setQuery]);

    const perPage = getLibraryGamesPerPage(width);

    const {
        data: page,
        isLoading,
        isFetching,
        isPlaceholderData,
        isError,
        refetch,
    } = useGames({
        page: query.page,
        limit: perPage,
        search: query.search || undefined,
        platform: query.platform || undefined,
        system: query.system.length > 0 ? query.system : undefined,
        genre: query.genre.length > 0 ? query.genre : undefined,
        sort: query.sort,
        excludeLogged: user ? query.excludeLogged : false,
    });

    // A quick add from the grid refetches it; under "Hide logged" or a sort
    // by popularity the game would jump or vanish from under the pointer.
    const fetched = useMemo(() => page?.data ?? [], [page]);
    const games = useHeldOrder(
        fetched,
        (game) => game.id,
        // The last filter's page, shown while the next loads, is no order
        // to hold.
        JSON.stringify([query, perPage, !!user, isPlaceholderData])
    );

    /* Nothing here for the search: look past the catalogue, as the
       masthead's search does, and bring back what turns up. */
    const searchTerm = query.search.trim();
    const settledEmpty = !!page && !isPlaceholderData && page.meta.total === 0;
    /* Only near misses ("witchr" for The Witcher) still look further: the
       game meant may be one the catalogue doesn't have yet. */
    const approximate = !!page && !isPlaceholderData && !!page.meta.approximate;
    const { reaching, found } = useCatalogueReach(
        searchTerm,
        !!user && (settledEmpty || approximate)
    );
    // Until the list has been asked again for what was just added.
    const lookingFurther =
        settledEmpty && !!searchTerm && (reaching || (found > 0 && isFetching));
    const total = page?.meta.total ?? 0;

    const pagination = usePagination({
        total,
        perPage,
        page: query.page,
        onPageChange: (next) => setQuery({ page: next }),
        maxPage: GAME_PAGE_MAX,
    });

    /* Past the end, from an old link or a total a few minutes behind: the
       server says where the end is, so go there rather than show nothing. */
    const pastTheEnd =
        !!page &&
        !isPlaceholderData &&
        games.length === 0 &&
        total > 0 &&
        query.page > pagination.pageCount;
    useEffect(() => {
        if (pastTheEnd) {
            setQuery({ page: pagination.pageCount }, { replace: true });
        }
    }, [pastTheEnd, pagination.pageCount, setQuery]);

    const { actionsFor, statusFor, logFor } = useTileActions();

    const failed = isError && !page;
    const showSkeletons =
        isLoading || (isPlaceholderData && games.length === 0);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title="Library"
                // Not "0 titles" while it loads: that says the library is
                // empty, which it isn't.
                note={
                    failed ? undefined : page ? (
                        `${formatCount(total)} ${plural(total, "title")}`
                    ) : (
                        <Skeleton className="mt-0.5 h-3.5 w-24" />
                    )
                }
            />

            <LibraryFilters
                query={query}
                setQuery={setQuery}
                searchDraft={searchDraft}
                onSearchDraft={setSearchDraft}
                platforms={platforms ?? []}
                systems={systems ?? []}
                genres={genres ?? []}
                isSignedIn={!!user}
            />

            {approximate && !showSkeletons && (
                <div className="flex flex-col gap-1">
                    <p
                        role="status"
                        className="flex items-center gap-2 text-body-sm text-content-secondary"
                    >
                        {reaching && (
                            <LoadingSpinner size="sm" label="Searching" />
                        )}
                        Nothing is called “{searchTerm}”, so these are the
                        closest titles.
                    </p>
                    {!reaching && <AskForGame term={searchTerm} />}
                </div>
            )}

            {showSkeletons ? (
                <div className="grid grid-cols-3 gap-x-4 gap-y-5 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
                    {Array.from({ length: perPage }, (_, i) => (
                        <TileSkeleton key={i} />
                    ))}
                </div>
            ) : failed ? (
                <LoadFailed
                    title="These games didn’t load"
                    onRetry={() => void refetch()}
                />
            ) : games.length === 0 && lookingFurther ? (
                <EmptyPlate
                    title={`Looking further for “${searchTerm}”`}
                    body="Not in the library yet. Looking for it now."
                    action={<LoadingSpinner size="md" label="Searching" />}
                />
            ) : games.length === 0 ? (
                <EmptyPlate
                    title="No titles match those filters"
                    body="Try a broader search, or clear the platform and genre filters."
                    action={
                        searchTerm ? (
                            <AskForGame term={searchTerm} />
                        ) : undefined
                    }
                />
            ) : (
                <div
                    className={
                        isPlaceholderData
                            ? "grid stagger grid-cols-3 gap-x-4 gap-y-5 opacity-60 transition-opacity md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7"
                            : "grid stagger grid-cols-3 gap-x-4 gap-y-5 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7"
                    }
                >
                    {games.map((game) => {
                        const log = logFor(game.id);
                        // The grid shows whatever it is ordered by.
                        const foot = libraryFoot(game, query.sort, log);
                        return (
                            <GameTile
                                key={game.id}
                                gameId={game.id}
                                title={game.title}
                                coverUrl={game.coverUrl}
                                platformSlugs={game.platforms}
                                platforms={platforms ?? []}
                                // Brand figure only with a real rating behind it.
                                rating={foot.rating}
                                ratingIsAverage={foot.average}
                                footValue={foot.value}
                                status={statusFor(game)}
                                meta={logMeta(logFor(game.id))}
                                actions={actionsFor(game)}
                                narrowFoot
                            />
                        );
                    })}
                </div>
            )}

            {/* Stacked and centred on a phone, as the profile's lists are. */}
            {!failed && (
                <div className="flex flex-col items-center gap-4 border-t border-subtle pt-5 sm:flex-row sm:flex-wrap sm:justify-between">
                    <PaginationSummary pagination={pagination} />
                    <Pagination pagination={pagination} />
                </div>
            )}
        </section>
    );
};

export default LibraryPage;
