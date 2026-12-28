import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigationType } from "react-router-dom";
import { X } from "lucide-react";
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
import Skeleton from "../../components/ui/Skeleton";
import Button from "../../components/ui/Button";
import EmptyPlate from "../../components/ui/EmptyPlate";
import LoadFailed from "../../components/ui/LoadFailed";
import LoadingSpinner from "../../components/LoadingSpinner";
import AskForGame from "../../components/game/AskForGame";
import LibraryFilters, {
    HideLogged,
    LibrarySort,
} from "./components/LibraryFilters";
import LibraryBrowse from "./components/LibraryBrowse";
import { getLibraryPageSize, LIBRARY_GRID } from "./lib/gamesPerPage";
import { isBrowsing, useLibraryQuery } from "./lib/useLibraryQuery";
import { logMeta } from "./lib/logMeta";
import { libraryFoot } from "./lib/libraryFoot";
import { formatCount, plural } from "../../lib/format";
import { cn } from "../../lib/cn";

/** The orders with nothing to show under a cover: a count of logs says
 *  little, and the title is the cover's own. */
const NO_FOOT = new Set(["logged", "title", "relevance"]);

const LibraryPage = () => {
    usePageMeta({
        title: "Library",
        // The server's words for the page, so the two agree.
        description: FIXED_PAGES["/library"]?.description,
    });

    const { user } = useAuth();
    const { width } = useWindowSize();
    const { query, setQuery, clear } = useLibraryQuery();
    const browsing = isBrowsing(query);

    /* The sort sits below the shelves, which go once it's used, so the
       answer starts from the top. Back and Forward return to where they
       were left instead (useScrollMemory). */
    const navigation = useNavigationType();
    const wasBrowsing = useRef(browsing);
    useEffect(() => {
        const left = wasBrowsing.current && !browsing;
        wasBrowsing.current = browsing;
        if (left && navigation !== "POP") {
            window.scrollTo({ top: 0, behavior: "instant" });
        }
    }, [browsing, navigation]);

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

    const perPage = getLibraryPageSize(width);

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

    const narrowed =
        !!searchTerm ||
        !!query.platform ||
        query.genre.length > 0 ||
        query.excludeLogged;
    const heading = !narrowed
        ? "Every game"
        : // A genre card was pressed, so the list is called what it said.
          (query.genre.length === 1 &&
              !searchTerm &&
              genres?.find((g) => g.slug === query.genre[0])?.name) ||
          `${formatCount(total)} ${plural(total, "game")}`;

    return (
        <div className="flex flex-col gap-9 lg:gap-12">
            <div className="flex flex-col gap-4 lg:gap-6">
                <h1 className="font-display text-title text-content">
                    Library
                </h1>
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
            </div>

            {browsing && <LibraryBrowse />}

            <section
                // Its own spacing from the search once the shelves have gone.
                className={cn(
                    "flex flex-col gap-5 lg:gap-6",
                    !browsing && "-mt-3 lg:-mt-5"
                )}
            >
                {!failed && !settledEmpty && (
                    <div className="flex min-h-11 items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-1">
                            <h2 className="truncate font-display text-section text-content">
                                {browsing || page ? (
                                    heading
                                ) : (
                                    <Skeleton className="h-5 w-28" />
                                )}
                            </h2>
                            {!browsing && (
                                <Button
                                    variant="ghost"
                                    size="touch"
                                    aria-label="Clear"
                                    onClick={clear}
                                    className={cn(
                                        "px-3! max-sm:-ml-2",
                                        // On a phone the order beside it
                                        // is its own way back.
                                        !narrowed && "max-sm:hidden"
                                    )}
                                >
                                    <X
                                        size={18}
                                        aria-hidden
                                        className="sm:hidden"
                                    />
                                    <span className="max-sm:hidden">Clear</span>
                                </Button>
                            )}
                        </div>
                        <div className="flex shrink-0 items-center gap-6">
                            {user && (
                                <div className="max-lg:hidden">
                                    <HideLogged
                                        query={query}
                                        setQuery={setQuery}
                                    />
                                </div>
                            )}
                            <LibrarySort query={query} setQuery={setQuery} />
                        </div>
                    </div>
                )}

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
                    <div className={LIBRARY_GRID} aria-hidden>
                        {Array.from({ length: perPage }, (_, i) => (
                            <Skeleton
                                key={i}
                                className="aspect-3/4 rounded-md"
                            />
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
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                {searchTerm && <AskForGame term={searchTerm} />}
                                <Button
                                    variant="secondary"
                                    size="touch"
                                    onClick={clear}
                                >
                                    Clear
                                </Button>
                            </div>
                        }
                    />
                ) : (
                    <div
                        className={cn(
                            LIBRARY_GRID,
                            "stagger",
                            isPlaceholderData && "opacity-60 transition-opacity"
                        )}
                    >
                        {games.map((game) => {
                            const log = logFor(game.id);
                            // The grid shows whatever it is ordered by.
                            const foot = NO_FOOT.has(query.sort)
                                ? undefined
                                : libraryFoot(game, query.sort, log);
                            return (
                                <GameTile
                                    key={game.id}
                                    gameId={game.id}
                                    title={game.title}
                                    coverUrl={game.coverUrl}
                                    platformSlugs={
                                        foot ? game.platforms : undefined
                                    }
                                    platforms={platforms ?? []}
                                    // Brand figure only with a real rating behind it.
                                    rating={foot?.rating}
                                    ratingIsAverage={foot?.average}
                                    footValue={foot?.value}
                                    status={statusFor(game)}
                                    meta={logMeta(log)}
                                    actions={actionsFor(game)}
                                    narrowFoot
                                />
                            );
                        })}
                    </div>
                )}

                {/* Stacked and centred on a phone, as the profile's lists are. */}
                {!failed && (
                    <div className="mt-2 flex flex-col items-center gap-4 sm:flex-row sm:flex-wrap sm:justify-between">
                        <PaginationSummary pagination={pagination} />
                        <Pagination pagination={pagination} />
                    </div>
                )}
            </section>
        </div>
    );
};

export default LibraryPage;
