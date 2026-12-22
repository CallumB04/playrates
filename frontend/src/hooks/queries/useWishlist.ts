import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type { WishlistPage } from "@playrates/shared";
import {
    fetchShelfConsoles,
    fetchShelfGenres,
    fetchUserWishlist,
    queryKeys,
    setMyWishlistOrder,
} from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { WISHLIST_ORDER } from "../../lib/orderSaves";
import { asMutation, useSettledOrder } from "../useSettledOrder";

export const useUserWishlist = (
    username: string,
    options: { system?: string; limit?: number } = {},
    enabled = true
) =>
    useQuery({
        queryKey: queryKeys.gameLogs.wishlist(
            username,
            options.system,
            options.limit
        ),
        queryFn: () => fetchUserWishlist(username, options),
        enabled: enabled && !!username,
        placeholderData: keepPreviousData,
    });

/**
 * Saves a new order, showing it straight away: the whole list moves on the
 * page at once, and goes back if the save fails. Every cached view of the
 * wishlist, filtered or cut to five, is put in the new order too. Only the
 * last of a run of moves is sent.
 */
export const useReorderWishlist = () => {
    const client = useQueryClient();
    const { user } = useAuth();
    const username = user?.username ?? "";
    const all = queryKeys.gameLogs.wishlistAll(username);
    const save = useMutation({
        mutationFn: (gameIds: number[]) => setMyWishlistOrder(gameIds),
        scope: { id: WISHLIST_ORDER },
    });
    // The top five on the profile may now hold different games.
    const refresh = () => client.invalidateQueries({ queryKey: all });

    const move = useSettledOrder(WISHLIST_ORDER, {
        show: async (gameIds: number[]) => {
            await client.cancelQueries({ queryKey: all });
            const before = client.getQueriesData<WishlistPage>({
                queryKey: all,
            });
            const rankOf = new Map(gameIds.map((id, i) => [id, i + 1]));
            client.setQueriesData<WishlistPage>(
                { queryKey: all },
                (page) =>
                    page && {
                        ...page,
                        data: page.data
                            .map((e) => ({
                                ...e,
                                rank: rankOf.get(e.gameId) ?? e.rank,
                            }))
                            .sort((a, b) => a.rank - b.rank),
                    }
            );
            return () => {
                for (const [key, page] of before) {
                    client.setQueryData(key, page);
                }
            };
        },
        save: save.mutateAsync,
        onSaved: refresh,
        onFailed: refresh,
    });
    return asMutation(move);
};

export const useShelfConsoles = (
    username: string,
    status: string,
    enabled = true
) =>
    useQuery({
        queryKey: queryKeys.gameLogs.shelfConsoles(username, status),
        queryFn: () => fetchShelfConsoles(username, status),
        enabled: enabled && !!username,
        staleTime: 60_000,
    });

/** The genres on one of someone's shelves, to filter it by. */
export const useShelfGenres = (
    username: string,
    status: string,
    enabled = true
) =>
    useQuery({
        queryKey: queryKeys.gameLogs.shelfGenres(username, status),
        queryFn: () => fetchShelfGenres(username, status),
        enabled: enabled && !!username,
        staleTime: 60_000,
    });
