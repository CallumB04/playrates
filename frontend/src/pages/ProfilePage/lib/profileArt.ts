import type { Game, Profile } from "@playrates/shared";
import { isArtwork, type HeroGame } from "../../HomePage/lib/heroArt";
import { hasWideArt } from "../../../lib/wideArt";

type Rated = Pick<Game, "esrbRating"> & Partial<Pick<Game, "pegiRating">>;

const FOR_TEENS = ["Early Childhood", "Everyone", "Everyone 10+", "Teen"];

/** Whether a game's art can be put in front of anyone at all: members, and
 *  visitors, can be 13. One nobody has rated isn't taken on trust. */
export const suitsAnyone = ({
    esrbRating,
    pegiRating,
}: Partial<Rated>): boolean =>
    esrbRating
        ? FOR_TEENS.includes(esrbRating) && pegiRating !== "18"
        : ["3", "7", "12"].includes(pegiRating ?? "");

type ArtGame = HeroGame & Partial<Rated>;

/**
 * The picture at the top of a profile: the background they chose, or the
 * wide art of a favourite, or of a game played lately, drawn art before a
 * screenshot. Where none suits the
 * viewer it's the first one's cover, which the page blurs to its colours.
 * Undefined when there's nothing of theirs to show.
 */
export const profileArt = (
    background: Profile["background"],
    /** Their favourites, then the ones they played last. */
    games: ArtGame[],
    /** The viewer has asked to see adult games, and said they're 18. */
    seesAdult: boolean
): HeroGame | undefined => {
    if (background)
        return {
            id: background.gameId ?? 0,
            title: "",
            coverUrl: null,
            artworkUrl: background.url,
            // Its tone isn't known. White words on dark hold on any.
            artTone: "dark",
            position: background.position,
        };
    const fit = games.filter(
        (game) => hasWideArt(game) && (seesAdult || suitsAnyone(game))
    );
    const found = fit.find((game) => isArtwork(game.artworkUrl!)) ?? fit[0];
    if (found) return { ...found, artTone: "dark" };
    const first = games.find((game) => game.coverUrl);
    return first && { ...first, artworkUrl: null, artTone: "dark" };
};
