import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
    wrappedYearAt,
    type FavouriteGame,
    type Profile,
    type ShelfGame,
} from "@playrates/shared";
import { useUserFavourites } from "../../../hooks/queries/useFavourites";
import { useUserShelf } from "../../../hooks/queries/useGameLogs";
import { useGaming25 } from "../../../hooks/queries/useGaming25";
import {
    usePinnedReviews,
    useUserReviews,
} from "../../../hooks/queries/useReviews";
import { useUserWishlist } from "../../../hooks/queries/useWishlist";
import { useWrapped } from "../../../hooks/queries/useWrapped";
import { usePinnableLists, usePinnedLists } from "./usePinnedLists";

/** The most a profile's top row holds. */
const TOP_GAMES = 6;

/**
 * What a profile opens with, and what its picture is drawn from: their
 * favourites, else the games they played last. Asked for on every tab,
 * which all share the picture.
 */
export const useTopGames = (
    username: string,
    canSee: boolean
): {
    favourites: FavouriteGame[];
    playing: ShelfGame[];
    recent: ShelfGame[];
    isLoading: boolean;
} => {
    const favourites = useUserFavourites(username, canSee);
    const none = favourites.data?.length === 0;
    const page = { sort: "played" as const, limit: TOP_GAMES };
    const playing = useUserShelf(username, "playing", page, canSee && none);
    const played = useUserShelf(username, "played", page, canSee && none);
    const { now, recent } = useMemo(() => {
        const latest = [...(playing.data?.data ?? [])].sort((a, b) =>
            b.rollup.updatedAt.localeCompare(a.rollup.updatedAt)
        );
        const gamesOf = (entries: { game: ShelfGame | null }[]) =>
            entries.flatMap(({ game }) => game ?? []);
        const now = gamesOf(latest).slice(0, TOP_GAMES);
        const playingNow = new Set(now.map((game) => game.id));
        return {
            now,
            // One being played again is only in the first.
            recent: gamesOf(played.data?.data ?? []).filter(
                (game) => !playingNow.has(game.id)
            ),
        };
    }, [playing.data, played.data]);

    return {
        favourites: favourites.data ?? [],
        playing: none ? now : [],
        recent: none ? recent : [],
        isLoading:
            canSee &&
            (favourites.isLoading || playing.isLoading || played.isLoading),
    };
};

/** Everything else on a profile's first tab, asked for at once: where each
 *  part goes depends on which of the others there are. */
export const useProfileParts = (
    { username, pinnedLists, pinnedReviews }: Profile,
    { isOwner, canSee }: { isOwner: boolean; canSee: boolean }
) => {
    const gaming25 = useGaming25(username, canSee);
    const wrapped = useWrapped(username, wrappedYearAt(new Date()), canSee);
    const lists = usePinnedLists(pinnedLists, canSee);
    const reviews = usePinnedReviews(username, pinnedReviews, canSee);
    const wishlist = useUserWishlist(username, { limit: TOP_GAMES }, canSee);

    // Whether they have any to pin, before there's a word about pinning.
    const [params] = useSearchParams();
    const asked = params.get("edit");
    const mine = isOwner && canSee;
    const askLists = mine && pinnedLists.length === 0;
    const askReviews = mine && pinnedReviews.length === 0;
    const myLists = usePinnableLists(username, askLists);
    const myReviews = useUserReviews(username, {
        page: 1,
        limit: 1,
        enabled: askReviews,
    });

    const pinned = reviews.data ?? [];
    return {
        gaming25: gaming25.data,
        hasWrapped: !!wrapped.data?.eligible,
        lists: lists.lists,
        reviews: pinned,
        wishlist: wishlist.data,
        /** Which of the two to offer a pin for. */
        promptLists:
            mine &&
            lists.lists.length === 0 &&
            (myLists.lists.length > 0 || asked === "pinned_lists"),
        promptReviews:
            mine &&
            pinned.length === 0 &&
            ((myReviews.data?.meta.total ?? 0) > 0 ||
                asked === "pinned_reviews"),
        isLoading:
            gaming25.isLoading ||
            wrapped.isLoading ||
            lists.isLoading ||
            reviews.isLoading ||
            wishlist.isLoading ||
            (askLists && myLists.isLoading) ||
            (askReviews && myReviews.isLoading),
    };
};
