import type {
    GameStatus,
    PlayedStatus,
    SheetImportRow,
    SheetMatch,
} from "@playrates/shared";
import { asStatus, type Mapping, type StatusChoice } from "./columns";
import type { Sheet } from "./parse";
import {
    dateOrderOf,
    toDate,
    toHours,
    toRating,
    type RatingScale,
} from "./values";

/** What the member chose beyond the columns themselves. */
export interface Choices {
    scale: RatingScale;
    /** Each status word's place. */
    statuses: Record<string, StatusChoice>;
    /** Each console word's console, or null to leave it off. */
    systems: Record<string, string | null>;
    /** Where a row goes with no status column, or a blank in it. */
    fallback: StatusChoice;
}

/** One row of the sheet, read: everything but which game it is. */
export interface SheetRow {
    /** Its place in the sheet, from 0. */
    index: number;
    title: string;
    status: GameStatus;
    playedStatus: PlayedStatus | null;
    rating: number | null;
    hours: number | null;
    system: string | null;
    startDate: string | null;
    finishDate: string | null;
}

/** The rows to match, read with the member's choices. A row with no name,
 *  or whose status they chose to skip, is left out. */
export const readRows = (
    sheet: Sheet,
    mapping: Mapping,
    choices: Choices
): SheetRow[] => {
    const col = (field: Mapping[number]) => mapping.indexOf(field);
    const [title, status, rating, hours, platform, started, finished] = [
        col("title"),
        col("status"),
        col("rating"),
        col("hours"),
        col("platform"),
        col("started"),
        col("finished"),
    ];
    if (title < 0) return [];
    const orderOf = (c: number) =>
        dateOrderOf(c < 0 ? [] : sheet.rows.map((r) => r[c] ?? ""));
    const startOrder = orderOf(started);
    const finishOrder = orderOf(finished);
    const cell = (row: string[], c: number) => (c < 0 ? "" : (row[c] ?? ""));

    return sheet.rows.flatMap((row, index) => {
        const name = cell(row, title);
        if (!name) return [];
        const word = cell(row, status);
        const placed = asStatus(
            word
                ? (choices.statuses[word] ?? choices.fallback)
                : choices.fallback
        );
        if (!placed) return [];
        const startDate = toDate(cell(row, started), startOrder);
        let finishDate = toDate(cell(row, finished), finishOrder);
        // A finish before the start can't be saved; the start is kept.
        if (startDate && finishDate && finishDate < startDate)
            finishDate = null;
        const console = cell(row, platform);
        return [
            {
                index,
                title: name.slice(0, 300),
                ...placed,
                rating: toRating(cell(row, rating), choices.scale),
                hours: toHours(cell(row, hours)),
                system: console ? (choices.systems[console] ?? null) : null,
                startDate,
                finishDate,
            },
        ];
    });
};

/** A row with the game it's going in as, and whether it's ticked. */
export interface Draft {
    row: SheetRow;
    match: SheetMatch;
    game: NonNullable<SheetMatch["game"]> | null;
    include: boolean;
}

/** Every game found starts ticked, the unsure ones too: they're flagged
 *  to check, but twenty near misses shouldn't mean twenty taps. */
export const startingDrafts = (
    rows: SheetRow[],
    matches: SheetMatch[]
): Draft[] =>
    rows.map((row, i) => {
        const match = matches[i] ?? { game: null, sure: false, logged: false };
        return { row, match, game: match.game, include: match.game !== null };
    });

/** Those to check first: unsure, then not found, then the rest, each in
 *  the sheet's order. */
export const reviewOrder = (drafts: Draft[]): Draft[] => {
    const rank = (d: Draft) => (!d.game ? 1 : d.match.sure ? 2 : 0);
    return [...drafts].sort(
        (a, b) => rank(a) - rank(b) || a.row.index - b.row.index
    );
};

/** What's sent: the ticked rows with a game, each game once, the first
 *  row for it winning. */
export const importFrom = (drafts: Draft[]): SheetImportRow[] => {
    const seen = new Set<number>();
    return drafts.flatMap(({ row, game, include }) => {
        if (!include || !game || seen.has(game.id)) return [];
        seen.add(game.id);
        return [
            {
                gameId: game.id,
                status: row.status,
                playedStatus: row.playedStatus,
                rating: row.rating,
                hours: row.hours,
                system: row.system,
                startDate: row.startDate,
                finishDate: row.finishDate,
            },
        ];
    });
};
