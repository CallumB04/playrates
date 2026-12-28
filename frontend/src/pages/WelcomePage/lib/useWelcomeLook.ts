import { useQuery } from "@tanstack/react-query";
import { fetchOnboardingBackgrounds } from "../../../api/endpoints/onboarding";
import { useJourney, type PickedGame } from "./journeyContext";
import { useWelcomeShelf } from "./useWelcomeShelf";

const SHOWN = 4;

export const useBackgrounds = () =>
    useQuery({
        queryKey: ["onboarding", "backgrounds"],
        queryFn: fetchOnboardingBackgrounds,
        staleTime: 5 * 60_000,
        retry: 2,
    });

/**
 * What their profile will have on it: the shelf they've just filled, or
 * whichever has something for someone who took another way before.
 */
export const useProfileShelf = (): { title: string; games: PickedGame[] } => {
    const { aim } = useJourney();
    const played = useWelcomeShelf("played").games;
    const backlog = useWelcomeShelf("backlog").games;
    const wishlist = useWelcomeShelf("wishlist").games;
    const shelves = {
        played: { title: "Played", games: played },
        backlog: { title: "Backlog", games: backlog },
        new: { title: "Wishlist", games: wishlist },
    };
    const own = shelves[aim === "around" || !aim ? "played" : aim];
    const from =
        [own, ...Object.values(shelves)].find((s) => s.games.length > 0) ?? own;
    // The ones they've rated say the most about them.
    const games = [...from.games].sort(
        (a, b) => (b.rating ?? -1) - (a.rating ?? -1)
    );
    return { title: from.title, games: games.slice(0, SHOWN) };
};
