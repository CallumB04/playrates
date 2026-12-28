import {
    useInfiniteQuery,
    useQueryClient,
    type QueryClient,
} from "@tanstack/react-query";
import type {
    OnboardingGames,
    OnboardingGenre,
    OnboardingList,
} from "@playrates/shared";
import { fetchGames, queryKeys, type GameListFilters } from "../../../api";
import { fetchOnboardingGames } from "../../../api/endpoints/onboarding";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";
import { useCatalogueReach, useGames } from "../../../hooks/queries/useGames";

/**
 * A page of the games prepared for a step. Where those can't be had, the
 * most logged ones, which every page of the site already leans on.
 */
export const loadGames = async (
    list: OnboardingList,
    genres: OnboardingGenre[],
    page: number
): Promise<OnboardingGames> => {
    try {
        const found = await fetchOnboardingGames(list, genres, page);
        if (found.data.length > 0 || page > 1) return found;
    } catch {
        // Falls through.
    }
    const { data } = await fetchGames({
        sort: "logged",
        limit: 30,
        page,
        count: false,
        forTeens: true,
    });
    return {
        data: data.map((game) => ({ ...game, kind: "popular" as const })),
        more: data.length === 30,
    };
};

const query = (
    list: OnboardingList,
    genres: OnboardingGenre[],
    set: number
) => ({
    queryKey: ["onboarding", "games", list, [...genres].sort().join(), set],
    queryFn: ({ pageParam }: { pageParam: number }) =>
        loadGames(list, [...genres].sort(), pageParam),
    initialPageParam: set,
    getNextPageParam: (last: OnboardingGames, _: unknown, page: number) =>
        last.more ? page + 1 : undefined,
    staleTime: 60 * 60_000,
    retry: 2,
});

/** Loaded while the step before is open, so there's no wait between them. */
export const prefetchGames = (
    client: QueryClient,
    list: OnboardingList,
    genres: OnboardingGenre[] = []
) => client.prefetchInfiniteQuery(query(list, genres, 1));

export const useWelcomeGames = (
    list: OnboardingList,
    genres: OnboardingGenre[],
    set: number
) => {
    const { data, isPending, isError, refetch, fetchNextPage, ...rest } =
        useInfiniteQuery(query(list, genres, set));
    return {
        games: data?.pages.flatMap((page) => page.data) ?? [],
        loading: isPending,
        failed: isError,
        retry: () => void refetch(),
        more: rest.hasNextPage && !rest.isFetchingNextPage,
        loadMore: () => void fetchNextPage(),
        /** What "Show me others" goes to: past everything seen so far, and
         *  round to the first when they run out. */
        nextSet: rest.hasNextPage ? set + (data?.pages.length ?? 1) : 1,
    };
};

/** One or two letters match too much to be worth asking about. */
const searchOf = (typed: string): string | undefined =>
    typed.length >= 2 ? typed : undefined;

const filtersFor = (typed: string): GameListFilters => ({
    // The game typed first, not the most logged game with those letters in.
    sort: "relevance",
    limit: 30,
    count: false,
    search: searchOf(typed),
});

/**
 * A search for a game they have in mind. Unlike the covers shown before it,
 * it finds everything, and looks further afield for one that isn't here yet.
 */
export const useGameSearch = (text: string) => {
    const typed = text.trim();
    const settled = useDebouncedValue(typed, 250);
    const client = useQueryClient();
    // A search already made shows at once; only a new one waits for a pause.
    const made = client.getQueryData(
        queryKeys.games.list({ ...filtersFor(typed) })
    );
    const term = made ? typed : settled;
    const searching = searchOf(typed) !== undefined;
    const { data, isLoading, isFetching, isError, isPlaceholderData, refetch } =
        useGames(filtersFor(term), { enabled: searchOf(term) !== undefined });
    /* Until what's shown is what was typed, the last search's covers would
       sit there looking like the answer. */
    const waiting = isLoading || isPlaceholderData || typed !== term;
    const answer = searching && !waiting ? data : undefined;
    const none = answer?.data.length === 0;
    const closest = !!answer?.meta.approximate;
    const { reaching, found } = useCatalogueReach(term, none || closest);

    return {
        searching,
        term,
        games: answer?.data ?? [],
        loading: searching && waiting && !isError,
        failed: isError,
        retry: () => void refetch(),
        none: !!none,
        closest,
        // Until the list has been asked again for what was just added.
        lookingFurther: reaching || (found > 0 && isFetching),
    };
};
