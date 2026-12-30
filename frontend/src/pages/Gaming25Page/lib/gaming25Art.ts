import { GAMING_25_CENTRE, type Gaming25Pick } from "@playrates/shared";
import { profileArt } from "../../ProfilePage/lib/profileArt";

/** The picture behind a Gaming 25: its favourite's, and nobody else's while
 *  there is one. Without, any one of the rest that has a picture to show.
 *  As a game's own page, it shows a game's art whatever its age rating:
 *  adult games never reach a viewer who hasn't asked for them. */
export const gaming25Art = (
    picks: Gaming25Pick[],
    /** From 0 up to 1: which of the rest. */
    chance: number
) => {
    const favourite = picks.find((p) => p.category === GAMING_25_CENTRE);
    if (favourite) return profileArt(null, [favourite.game], true);
    const arts = picks.flatMap(({ game }) => {
        const art = profileArt(null, [game], true);
        return art ? [art] : [];
    });
    const wide = arts.filter((art) => art.artworkUrl);
    const from = wide.length > 0 ? wide : arts;
    return from[Math.floor(chance * from.length)];
};
