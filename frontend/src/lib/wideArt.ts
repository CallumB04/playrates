import { igdbSized } from "@playrates/shared";

/** Whether a game has a wide picture of its own. The API answers with the
 *  cover where it hasn't, which filled a screen with one blurred corner. */
export const hasWideArt = (game: {
    coverUrl: string | null;
    artworkUrl: string | null;
}): boolean =>
    !!game.artworkUrl &&
    (!game.coverUrl ||
        igdbSized(game.artworkUrl, "cover_big") !==
            igdbSized(game.coverUrl, "cover_big"));
