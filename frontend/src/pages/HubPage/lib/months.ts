import type { Game } from "@playrates/shared";

export interface ReleaseMonth {
    /** "2027-01". */
    key: string;
    /** "January". */
    name: string;
    year: string;
    games: Game[];
}

const monthName = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    timeZone: "UTC",
});

/** A game known only to its quarter or its year is stored against the last
 *  day of it, which isn't when it's out. */
const hasMonth = (game: Game): boolean =>
    game.releaseDate !== null &&
    game.releasePrecision !== "quarter" &&
    game.releasePrecision !== "year";

/** Games to come, soonest first, by the month they're out, and apart, the
 *  ones with no month to go under. */
export const byMonth = (
    games: Game[]
): { months: ReleaseMonth[]; undated: Game[] } => {
    const months = new Map<string, ReleaseMonth>();
    const undated: Game[] = [];
    const seen = new Set<number>();
    for (const game of games) {
        // A game added between two pages can put another on both.
        if (seen.has(game.id)) continue;
        seen.add(game.id);
        if (!hasMonth(game)) {
            undated.push(game);
            continue;
        }
        const key = game.releaseDate!.slice(0, 7);
        const month = months.get(key) ?? {
            key,
            name: monthName.format(new Date(`${key}-01T00:00:00Z`)),
            year: key.slice(0, 4),
            games: [],
        };
        month.games.push(game);
        months.set(key, month);
    }
    return {
        months: [...months.values()].sort((a, b) => a.key.localeCompare(b.key)),
        undated,
    };
};
