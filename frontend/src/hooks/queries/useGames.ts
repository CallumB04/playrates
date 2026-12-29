import { useEffect, useRef } from "react";
import {
    keepPreviousData,
    useInfiniteQuery,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type { Game, GameTimeToBeat } from "@playrates/shared";
import {
    fetchGameById,
    fetchGames,
    fetchGameRelated,
    fetchGameShelves,
    fetchGameBackdrops,
    fetchGameStats,
    fetchGameTimeToBeat,
    fetchGenres,
    fetchPlatforms,
    fetchPlatformSystems,
    fetchSiteStats,
    queryKeys,
    searchGames,
    type GameListFilters,
} from "../../api";
import { useDebouncedValue } from "../useDebouncedValue";

const REACH_PAUSE_MS = 600;

export const useGames = (
    filters: GameListFilters = {},
    { enabled = true }: { enabled?: boolean } = {}
) =>
    useQuery({
        enabled,
        queryKey: queryKeys.games.list({ ...filters }),
        /* A search typed past is dropped, and one that timed out isn't sent
           again: the same words would only take as long. */
        queryFn: ({ signal }) =>
            fetchGames(filters, filters.search ? signal : undefined),
        ...(filters.search && { retry: false }),
        staleTime: 5 * 60_000,
        // Hold the previous page while the next loads, or the grid blanks.
        placeholderData: keepPreviousData,
    });

/** The library's shelves. An extra on the page: it's no worse without them,
 *  so a failure is left at that. */
export const useGameShelves = (enabled: boolean) =>
    useQuery({
        enabled,
        queryKey: queryKeys.games.shelves,
        queryFn: fetchGameShelves,
        staleTime: 30 * 60_000,
        retry: false,
    });

/** As many as the API gives at once: a few months' worth. */
const UPCOMING_PER_PAGE = 100;

/** Games not out yet, soonest first. */
export const useUpcomingGames = () =>
    useInfiniteQuery({
        queryKey: queryKeys.games.upcoming,
        queryFn: ({ pageParam }) =>
            fetchGames({
                sort: "upcoming",
                page: pageParam,
                limit: UPCOMING_PER_PAGE,
            }),
        initialPageParam: 1,
        getNextPageParam: ({ meta }) =>
            meta.page * meta.limit < meta.total ? meta.page + 1 : undefined,
        staleTime: 5 * 60_000,
    });

/**
 * Games for a box that searches as you type. The catalogue answers at once;
 * only when it's short, and the typing has stopped, is IGDB asked for more.
 */
export const useGameTypeahead = (
    term: string,
    limit: number,
    enabled: boolean
) => {
    const paused = useDebouncedValue(term, REACH_PAUSE_MS);
    const own = useQuery({
        queryKey: queryKeys.games.typeahead(term, limit, false),
        queryFn: ({ signal }) =>
            searchGames(term, limit, { remote: false, signal }),
        enabled,
        staleTime: 30_000,
        retry: false,
    });
    const thin = enabled && !!own.data?.meta.thin;
    const wider = useQuery({
        queryKey: queryKeys.games.typeahead(term, limit, true),
        // Seen through once sent: what it finds is kept for the next person.
        queryFn: () => searchGames(term, limit),
        enabled: thin && paused === term,
        staleTime: 5 * 60_000,
        retry: false,
    });
    const reaching = thin && !wider.data && !wider.isError;
    return {
        games: (thin && wider.data ? wider.data : own.data)?.data ?? [],
        /** The rows on show aren't the last word yet. */
        isFetching: own.isFetching || reaching,
        /** The catalogue has answered, so these rows can be chosen. */
        answered: !own.isFetching,
    };
};

/**
 * When the library's search comes back empty, the search the masthead uses:
 * it reaches IGDB and adds what it finds to the catalogue. The library's own
 * list is then fetched again, so the new games turn up in the grid with its
 * filters still applied. Signed in only, like the endpoint.
 */
export const useCatalogueReach = (term: string, enabled: boolean) => {
    const queryClient = useQueryClient();
    /* Each reach can write twenty games, so only the term someone stopped
       at goes, not every one they typed through on the way. */
    const paused = useDebouncedValue(term, REACH_PAUSE_MS);
    const wanted = enabled && term.length >= 2;
    const { data, isFetching } = useQuery({
        queryKey: queryKeys.games.reach(term),
        queryFn: () => searchGames(term),
        enabled: wanted && paused === term,
        staleTime: 5 * 60_000,
    });

    // Once per term: the list coming back empty again must not loop.
    const refreshedFor = useRef<string | null>(null);
    const found = data?.data.length ?? 0;
    useEffect(() => {
        if (!found || refreshedFor.current === term) return;
        refreshedFor.current = term;
        void queryClient.invalidateQueries({
            queryKey: ["games", "list"],
        });
    }, [found, term, queryClient]);

    return {
        reaching: isFetching || (wanted && !data && paused !== term),
        found,
    };
};

export const useGame = (id: number | undefined) =>
    useQuery<Game>({
        queryKey: queryKeys.games.byId(id ?? 0),
        queryFn: () => fetchGameById(id!),
        enabled: typeof id === "number" && id > 0,
        staleTime: 5 * 60_000,
    });

/** Loads a game ahead of the click, so its page opens with it already in
 *  hand. Same key and freshness as useGame, so the page just reads it. */
export const usePrefetchGame = () => {
    const queryClient = useQueryClient();
    return (id: number) =>
        queryClient.prefetchQuery({
            queryKey: queryKeys.games.byId(id),
            queryFn: () => fetchGameById(id),
            staleTime: 5 * 60_000,
        });
};

export const useGameStats = (id: number | undefined) =>
    useQuery({
        queryKey: queryKeys.games.stats(id ?? 0),
        queryFn: () => fetchGameStats(id!),
        enabled: typeof id === "number" && id > 0,
    });

/** A game's times, asked for apart only when the game says they're pending:
 *  the first ask goes to IGDB, and the game's page shouldn't wait for it. */
export const useGameTimeToBeat = (
    game: Game | undefined
): GameTimeToBeat | null => {
    const { data } = useQuery({
        queryKey: queryKeys.games.timeToBeat(game?.id ?? 0),
        queryFn: () => fetchGameTimeToBeat(game!.id),
        enabled: !!game?.timeToBeatPending,
        staleTime: Infinity,
        // An extra on the page, and each try is another wait on IGDB.
        retry: false,
    });
    return game?.timeToBeat ?? data ?? null;
};

/** Kept for the session: the first ask may go to IGDB, and the answer is
 *  then fixed on the server. */
export const useGameBackdrops = (id: number | undefined) =>
    useQuery({
        queryKey: queryKeys.games.backdrops(id ?? 0),
        queryFn: () => fetchGameBackdrops(id!),
        enabled: typeof id === "number" && id > 0,
        staleTime: Infinity,
    });

/** Not urgent: it sits below everything else on the page, and changes only
 *  when the catalogue does. */
export const useGameRelated = (id: number | undefined) =>
    useQuery({
        queryKey: queryKeys.games.related(id ?? 0),
        queryFn: () => fetchGameRelated(id!),
        enabled: typeof id === "number" && id > 0,
        staleTime: 30 * 60_000,
    });

export const usePlatforms = () =>
    useQuery({
        queryKey: queryKeys.platforms,
        queryFn: fetchPlatforms,
        staleTime: Infinity, // reference data
    });

export const usePlatformSystems = () =>
    useQuery({
        queryKey: queryKeys.platformSystems,
        queryFn: fetchPlatformSystems,
        staleTime: Infinity, // reference data
    });

export const useGenres = () =>
    useQuery({
        queryKey: queryKeys.genres,
        queryFn: fetchGenres,
        staleTime: Infinity, // reference data
    });

export const useSiteStats = () =>
    useQuery({
        queryKey: queryKeys.stats,
        queryFn: fetchSiteStats,
        staleTime: 60_000,
    });
