import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
    ONBOARDING_GENRES,
    type Game,
    type OnboardingList,
} from "@playrates/shared";
import {
    fetchOnboarding,
    fetchOnboardingGames,
} from "../../api/endpoints/onboarding";
import { useAuth } from "../../contexts/AuthContext";
import { useMyGameLogIds, useMyShelf } from "./useGameLogs";
import { useNewMembers, useSharedPlayers, useTasteMatches } from "./useFriends";

export const SUGGESTED = 6;
const UPCOMING = 2;

export type SuggestedGame = Pick<
    Game,
    "id" | "title" | "coverUrl" | "releaseDate" | "releasePrecision"
> & { upcoming?: boolean };

/**
 * Six games for an empty shelf, from the ones prepared for the welcome: the
 * same for everyone, and fit for a 13-year-old. A wishlist goes by the
 * genres they picked there, or a bit of everything if they picked none.
 */
export const useSuggestedGames = (
    list: OnboardingList | null
): { games: SuggestedGame[]; isLoading: boolean } => {
    const { user } = useAuth();
    const { data: logged, isLoading: idsLoading } = useMyGameLogIds();
    const { data, isLoading } = useQuery({
        queryKey: ["suggestions", list, user?.id],
        queryFn: async () => {
            const genres =
                list === "wishlist"
                    ? await fetchOnboarding().then(
                          (o) => o.genres,
                          () => []
                      )
                    : [];
            const all = list === "wishlist" && genres.length === 0;
            const { data } = await fetchOnboardingGames(
                list!,
                all ? [...ONBOARDING_GENRES] : [...genres].sort(),
                1
            );
            return data;
        },
        enabled: !!user && !!list,
        staleTime: 60 * 60_000,
    });

    /* The six settle once and stay put: worked out again after a tap, the
       game just added would vanish from under the finger. */
    const ready = !!data && !idsLoading;
    const games = useMemo(() => {
        const had = new Set((logged ?? []).map((l) => l.gameId));
        const fresh = (data ?? [])
            .filter((game) => !had.has(game.id))
            .map((game) => ({ ...game, upcoming: game.kind === "upcoming" }));
        // Room kept for a couple not out yet, or the well-known ones fill it.
        const soon = fresh.filter((game) => game.upcoming).slice(0, UPCOMING);
        const out = fresh.filter((game) => !game.upcoming);
        return [...out.slice(0, SUGGESTED - soon.length), ...soon];
        // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    }, [ready, data]);
    return { games: ready ? games : [], isLoading: isLoading || idsLoading };
};

/** The games they rated highest, for favourites nobody has chosen yet; until
 *  they've rated any that high, ones most people have played. */
export const useSuggestedFavourites = (): {
    games: SuggestedGame[];
    yours: boolean;
} => {
    const { data: shelf } = useMyShelf("played", {
        sort: "rating",
        limit: SUGGESTED,
    });
    const loved = (shelf?.data ?? []).flatMap((entry) =>
        entry.game && (entry.rollup.rating ?? 0) >= 7 ? [entry.game] : []
    );
    const popular = useSuggestedGames(
        shelf && loved.length === 0 ? "played" : null
    );
    return loved.length > 0
        ? { games: loved, yours: true }
        : { games: popular.games, yours: false };
};

/** People to start with: who rates like them, then who plays the same, then
 *  whoever joined lately. */
export const useSuggestedPeople = () => {
    const matches = useTasteMatches();
    const shared = useSharedPlayers();
    const joined = useNewMembers();
    const lists = [matches.data, shared.data, joined.data];
    const found = lists.find((list) => (list?.length ?? 0) > 0);
    return matches.isPending || shared.isPending
        ? []
        : (found ?? []).slice(0, SUGGESTED).map(({ user }) => user);
};
