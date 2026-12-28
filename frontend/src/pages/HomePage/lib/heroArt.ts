import type { Game } from "@playrates/shared";
import type { HeroTone } from "../../../lib/heroTone";
import { hasWideArt } from "../../../lib/wideArt";

/** A game at the top of Home, and the picture it stands on. */
export type HeroGame = Pick<
    Game,
    "id" | "title" | "coverUrl" | "artworkUrl" | "artTone"
>;

/** Dark until the picture is known to be pale: white words on a dark
 *  ground hold over either. With no picture at all, the page itself. */
export const toneFor = (game: HeroGame | undefined): HeroTone => {
    if (!game?.artworkUrl && !game?.coverUrl) return "page";
    return hasWideArt(game) && game.artTone === "light" ? "page" : "dark";
};

/** One of these games with a wide picture, another each day. */
export const artOfTheDay = <T extends HeroGame>(
    games: T[],
    now: Date = new Date()
): T | undefined => {
    const wide = games.filter(hasWideArt);
    return wide[Math.floor(now.getTime() / 86_400_000) % wide.length];
};
