import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type {
    GameLog,
    GameLogCreate,
    GameLogInput,
    GameLogSummary,
    ReviewInput,
} from "@playrates/shared";
import {
    ApiError,
    createLog,
    deleteLog,
    patchLog,
    deleteLogReview,
    fetchMyGameLogIds,
    fetchMyLogBundle,
    fetchMyShelf,
    fetchUserLogBundle,
    fetchUserShelf,
    fetchUserStats,
    queryKeys,
    saveLogReview,
    updateLog,
    type GameListFilters,
    type GameLogPage,
} from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { useNotify } from "../../contexts/NotificationContext";
import {
    addSettled,
    pendingAdds,
    withPendingAdds,
} from "../../lib/pendingAdds";
import { orderSaved, WISHLIST_ORDER } from "../../lib/orderSaves";
import { STATUS_PRESENTATION } from "../../constants/gameStatus";

/** The ordering, flattened for a cache key. */
const orderKey = (page?: GameLogPage) =>
    `${page?.sort ?? ""}:${page?.direction ?? ""}:${page?.playedStatus ?? ""}:${page?.limit ?? ""}:${page?.q ?? ""}:${page?.system ?? ""}:${page?.genre ?? ""}:${page?.common ?? ""}`;

export const useMyShelf = (
    status?: string,
    page?: GameLogPage,
    enabled = true
) => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.gameLogs.mine(status, page?.page, orderKey(page)),
        queryFn: () => fetchMyShelf(status, page),
        enabled: enabled && !!user,
        placeholderData: keepPreviousData,
    });
};

export const useUserShelf = (
    username: string,
    status?: string,
    page?: GameLogPage,
    // Off when the games are private to this viewer, so it never asks.
    enabled = true
) =>
    useQuery({
        queryKey: queryKeys.gameLogs.byUsername(
            username,
            status,
            page?.page,
            orderKey(page)
        ),
        queryFn: () => fetchUserShelf(username, status, page),
        enabled: enabled && !!username,
        placeholderData: keepPreviousData,
    });

/** The caller's logs of one game, a review on each, and the totals. */
export const useMyLogBundle = (gameId: number, enabled = true) => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    return useQuery({
        queryKey: queryKeys.gameLogs.mineForGame(gameId),
        queryFn: async () => {
            await addSettled(queryClient, gameId);
            return fetchMyLogBundle(gameId);
        },
        enabled: enabled && !!user && gameId > 0,
    });
};

export const useUserLogBundle = (
    username: string | undefined,
    gameId: number,
    enabled = true
) =>
    useQuery({
        queryKey: queryKeys.gameLogs.forUserAndGame(username ?? "", gameId),
        queryFn: () => fetchUserLogBundle(username!, gameId),
        enabled: enabled && !!username && gameId > 0,
    });

/** Every game the caller has logged, as a lookup. Unpaginated: a tile asking
 *  "have I logged this?" needs a complete answer. */
export const useMyGameLogIds = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    return useQuery({
        queryKey: queryKeys.gameLogs.mineIds,
        queryFn: async () =>
            withPendingAdds(queryClient, await fetchMyGameLogIds()),
        enabled: !!user,
        staleTime: 60_000,
    });
};

export const useUserStats = (username: string, year?: number, enabled = true) =>
    useQuery({
        queryKey: queryKeys.userStats(username, year),
        queryFn: () => fetchUserStats(username, year),
        enabled: enabled && !!username,
    });

/** Lists of games no log of yours can change. One leaving out what you've
 *  logged always can. */
const unmovedByLogs = (filters: GameListFilters): boolean =>
    !filters.excludeLogged &&
    (!!filters.trending || filters.sort === "released");

/** Sent, and no answer: it may have saved all the same. */
const unanswered = (error: unknown): boolean =>
    error instanceof ApiError &&
    error.status === undefined &&
    error.code !== "offline";

/**
 * Logs a game, and looks before calling it a failure. On a slow connection
 * the answer can be lost after the log is in, and pressing again was then
 * turned down as logged already. A bare add to a shelf the game is on has
 * nothing left to save either.
 */
const createLogSurely = async (input: GameLogCreate): Promise<GameLog> => {
    try {
        return await createLog(input);
    } catch (error) {
        const bare = Object.keys(input).every(
            (field) => field === "gameId" || field === "status"
        );
        const taken =
            error instanceof ApiError && error.code === "platform_taken";
        if (!unanswered(error) && !(bare && taken)) throw error;
        const bundle = await fetchMyLogBundle(input.gameId).catch(() => null);
        const landed = bundle?.logs.find(
            (log) =>
                log.status === input.status &&
                (log.system ?? null) === (input.system ?? null)
        );
        if (!landed) throw error;
        return landed;
    }
};

/** Writes invalidate the lists, the game's stats and the site totals, so no
 *  caller has to know what else went stale. */
export const useLogMutations = ({
    quiet = false,
}: {
    /** The caller says itself when a save fails, all at once. */
    quiet?: boolean;
} = {}) => {
    const queryClient = useQueryClient();

    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: ["gamelogs"] });
        // a profile's shelf counts and hours, the home page's too
        queryClient.invalidateQueries({ queryKey: ["userStats"] });
        // not trending, a daily tally, nor the newest releases
        queryClient.invalidateQueries({
            queryKey: queryKeys.games.all,
            predicate: ({ queryKey: [, kind, filters] }) =>
                kind !== "list" || !unmovedByLogs(filters as GameListFilters),
        });
        queryClient.invalidateQueries({ queryKey: queryKeys.stats });
        // a review card shows its log's rating and hours
        queryClient.invalidateQueries({ queryKey: ["reviews"] });
        /* A log can earn XP, move a task or a streak, tick off a setup step
           or level you up, and your level rides on your profile. Progress
           itself refreshes once a run of saves is over (app/queryClient). */
        queryClient.invalidateQueries({ queryKey: ["profiles"] });
        // the games you share with people, and whose ratings match yours
        queryClient.invalidateQueries({ queryKey: queryKeys.friends.shared });
        queryClient.invalidateQueries({ queryKey: queryKeys.friends.matches });
        // a date or a new game can be what gives you a Wrapped
        queryClient.invalidateQueries({ queryKey: queryKeys.wrapped.all });
    };

    // It may have saved without saying so, so what's on screen is a guess.
    const onError = (error: unknown) => {
        if (unanswered(error)) invalidate();
    };

    /* A log can put a game on the wishlist or take it off, and the server
       turns down an order that no longer matches what's there. */
    const afterReorder = async <T>(save: () => Promise<T>): Promise<T> => {
        await orderSaved(queryClient, WISHLIST_ORDER);
        return save();
    };

    const create = useMutation({
        mutationFn: (input: GameLogCreate) =>
            afterReorder(() => createLogSurely(input)),
        onSuccess: invalidate,
        onError,
        meta: { quiet },
    });

    const update = useMutation({
        mutationFn: ({
            logId,
            input,
        }: {
            logId: number;
            input: GameLogInput;
        }) => afterReorder(() => updateLog(logId, input)),
        onSuccess: invalidate,
        onError,
    });

    const patch = useMutation({
        mutationFn: ({
            logId,
            input,
        }: {
            logId: number;
            input: Partial<GameLogInput>;
        }) => afterReorder(() => patchLog(logId, input)),
        onSuccess: invalidate,
        onError,
    });

    const remove = useMutation({
        mutationFn: (logId: number) => afterReorder(() => deleteLog(logId)),
        onSuccess: invalidate,
        onError,
    });

    const saveReview = useMutation({
        mutationFn: ({ logId, input }: { logId: number; input: ReviewInput }) =>
            saveLogReview(logId, input),
        onSuccess: invalidate,
        onError,
    });

    const removeReview = useMutation({
        mutationFn: (logId: number) => deleteLogReview(logId),
        onSuccess: invalidate,
        onError,
    });

    return { create, update, patch, remove, saveReview, removeReview };
};

export type QuickAddStatus = "backlog" | "wishlist";

/**
 * One tap, no popup: backlog and wishlist are a single field each. Says how
 * it went either way, and rejects on failure — the tile that asked holds its
 * other buttons still until it hears back, and has to know when to let go.
 */
export const useQuickAdd = () => {
    const { create } = useLogMutations();
    const notify = useNotify();
    const queryClient = useQueryClient();

    return async (gameId: number, title: string, status: QuickAddStatus) => {
        const shelf = STATUS_PRESENTATION[status].label.toLowerCase();

        /* Every tile and badge reading "have I logged this?" shows it at
           once, rather than a round trip later; a failure puts it back. */
        const key = queryKeys.gameLogs.mineIds;
        await queryClient.cancelQueries({ queryKey: key });
        const summary: GameLogSummary = {
            gameId,
            status,
            playedStatus: null,
            rating: null,
            // A real id comes with the refetch the save sets off.
            logs: [
                {
                    id: -gameId,
                    system: null,
                    status,
                    playedStatus: null,
                    rating: null,
                },
            ],
        };
        const adding = pendingAdds(queryClient);
        const saved = create.mutateAsync({ gameId, status });
        adding.set(gameId, { summary, saved });
        queryClient.setQueryData<GameLogSummary[]>(
            key,
            (logs) => logs && withPendingAdds(queryClient, logs)
        );

        try {
            await saved.finally(() => adding.delete(gameId));
            notify(`${title} added to your ${shelf}`, "success");
        } catch (error) {
            // Only this game: another may have been added meanwhile.
            queryClient.setQueryData<GameLogSummary[]>(key, (logs) =>
                logs?.filter((log) => log.logs[0]?.id !== -gameId)
            );
            void queryClient.invalidateQueries({ queryKey: key });
            notify(`Couldn’t add that to your ${shelf}`, "error");
            throw error;
        }
    };
};
