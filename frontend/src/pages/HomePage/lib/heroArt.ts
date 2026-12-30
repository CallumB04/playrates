import type { Game } from "@playrates/shared";
import type { HeroTone } from "../../../lib/heroTone";
import { hasWideArt } from "../../../lib/wideArt";

/** A game at the top of Home, and the picture it stands on. */
export type HeroGame = Pick<
    Game,
    "id" | "title" | "coverUrl" | "artworkUrl" | "artTone"
> & {
    /** Which part of the picture shows, 0 the top to 100 the bottom, where
     *  a member has chosen it for their profile. */
    position?: number;
    /** Out of focus: its colours and light, without what's happening in it
     *  or any words it has. */
    soft?: boolean;
};

/** Horizon, as in the welcome, where a member has no picture of their own
 *  yet. Chosen by hand: it's the first thing they see, and they can be 13. */
export const HORIZON: HeroGame = {
    id: 0,
    title: "",
    coverUrl: null,
    artworkUrl: "https://images.igdb.com/igdb/image/upload/t_1080p/ar1cwx.jpg",
    artTone: "dark",
};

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

/** IGDB names its artworks `ar…`. Anything else can be a screenshot, words,
 *  maps and all. */
export const isArtwork = (url: string) => /\/ar\w+\.\w+$/.test(url);

/** The picture behind a shelf: drawn art before a screenshot, whose own
 *  words would sit under the shelf's. With no wide one, a cover out of
 *  focus, so there's always something there. */
export const shelfArt = (
    games: HeroGame[]
): { url: string; soft?: boolean } | undefined => {
    const urls = games.filter(hasWideArt).flatMap((g) => g.artworkUrl ?? []);
    const wide = urls.find(isArtwork) ?? urls[0];
    if (wide) return { url: wide };
    const cover = games.find((g) => g.coverUrl)?.coverUrl;
    return cover ? { url: cover, soft: true } : undefined;
};
