import { useQuery } from "@tanstack/react-query";
import { fetchOnboardingBackgrounds } from "../../../api/endpoints/onboarding";
import { useMyShelf } from "../../../hooks/queries/useGameLogs";
import { useJourney, type PickedGame } from "./journeyContext";
import { toPicked, useWelcomeShelf } from "./useWelcomeShelf";

const SHOWN = 4;

export const useBackgrounds = () =>
    useQuery({
        queryKey: ["onboarding", "backgrounds"],
        queryFn: fetchOnboardingBackgrounds,
        staleTime: 5 * 60_000,
        retry: 2,
    });

/**
 * The games their profile will have on it: the shelf they've just filled, or
 * whichever has something for someone who took another way before. A game
 * picked for them to play leads the backlog it came off.
 */
export const useProfileShelf = (): PickedGame[] => {
    const { aim, preview } = useJourney();
    const played = useWelcomeShelf("played").games;
    const backlog = useWelcomeShelf("backlog").games;
    const wishlist = useWelcomeShelf("wishlist").games;
    const now = useMyShelf("playing", { sort: "added", limit: SHOWN }, !preview)
        .data?.data;
    const playing = preview ? [] : (now ?? []).flatMap(toPicked);
    // The ones they've rated say the most about them.
    const byRating = (games: PickedGame[]) =>
        [...games].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    const shelves = {
        played: byRating(played),
        backlog: [
            ...playing,
            // The two shelves are read apart, so one can still have it.
            ...byRating(backlog).filter(
                ({ game }) => !playing.some((p) => p.game.id === game.id)
            ),
        ],
        new: byRating(wishlist),
    };
    const own = shelves[aim === "around" || !aim ? "played" : aim];
    const games =
        [own, ...Object.values(shelves)].find((s) => s.length > 0) ?? own;
    return games.slice(0, SHOWN);
};
