import type { ReactNode } from "react";
import type { Game, GameSort } from "@playrates/shared";
import type { GameLogSummary } from "@playrates/shared";
import {
    formatHours,
    formatLogCount,
    formatReleaseShort,
    releaseYear,
} from "../../../lib/format";
import CriticScore from "../../../lib/criticScore";

/** What a tile prints under its cover, the way a profile shelf does. A rating
 *  comes back as a number for the badge; everything else is already text. */
export interface LibraryFoot {
    rating?: number | null;
    /** The rating is the community average. */
    average?: boolean;
    value?: ReactNode;
}

/**
 * The library shows whatever it is ordered by, so the ordering is legible.
 *
 * Title is the exception, having nothing of its own to show — the titles are
 * right there — so it keeps the tile's resting figure: the viewer's own
 * rating where they have logged the game, and the release year otherwise.
 */
export const libraryFoot = (
    game: Game,
    sort: GameSort,
    log?: Pick<GameLogSummary, "rating">
): LibraryFoot => {
    switch (sort) {
        case "logged":
            return { value: formatLogCount(game.logCount) };
        case "rating":
            return { rating: game.avgRating, average: true };
        case "critic":
        case "acclaimed":
            // The same coloured box as on the game page.
            return { value: <CriticScore score={game.criticScore} /> };
        case "shortest":
        case "longest":
            return { value: formatHours(game.timeToBeat?.normally) };
        case "released":
            return { value: releaseYear(game.releaseDate) };
        case "upcoming":
            return {
                value: formatReleaseShort(
                    game.releaseDate,
                    game.releasePrecision
                ),
            };
        case "title":
        case "relevance":
            return log
                ? { rating: log.rating }
                : { value: releaseYear(game.releaseDate) };
    }
};
