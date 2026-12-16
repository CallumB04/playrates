import { SHEET_IMPORT_MAX, type SheetImportResult } from "@playrates/shared";
import type { Sheet } from "../../lib/sheetImport/parse";
import type { FileProblem } from "../../lib/sheetImport/readFile";
import type { Field, StatusChoice } from "../../lib/sheetImport/columns";
import { formatCount, plural } from "../../lib/format";

export const FIELD_LABELS: Record<Field, string> = {
    title: "Game name",
    status: "Status",
    rating: "Rating",
    hours: "Hours played",
    platform: "Console",
    started: "Date started",
    finished: "Date finished",
};

export const STATUS_LABELS: Record<StatusChoice, string> = {
    played: "Played",
    finished: "Played, finished",
    mastered: "Played, mastered",
    shelved: "Played, shelved",
    playing: "Playing",
    backlog: "Backlog",
    wishlist: "Wishlist",
    skip: "Skip these",
};

export const games = (n: number) => `${formatCount(n)} ${plural(n, "game")}`;

/** The toast once it's in. */
export const importedMessage = ({ added, updated }: SheetImportResult) => {
    if (added === 0 && updated === 0)
        return "Nothing new: those were all on your shelves already.";
    if (updated === 0) return `Added ${games(added)}.`;
    if (added === 0) return `Filled in ${games(updated)} you’d logged already.`;
    return `Added ${games(added)}, filled in ${formatCount(updated)} you’d logged already.`;
};

/** Why a file couldn't be read. */
export const FILE_PROBLEMS: Record<FileProblem, string> = {
    unsupported:
        "That kind of file can’t be read here. Save it as CSV or Excel (.xlsx) from your spreadsheet app, then choose it again.",
    unreadable:
        "We couldn’t read that file. Save it again as CSV or Excel (.xlsx), then choose it again.",
};

/** Why a sheet can't go on, or null if it can. */
export const sheetProblem = (sheet: Sheet): string | null => {
    if (sheet.rows.length === 0) {
        return "We couldn’t find any rows in that. The first row should name the columns, with a game on each row under it.";
    }
    if (sheet.rows.length > SHEET_IMPORT_MAX) {
        return `That’s more than ${formatCount(SHEET_IMPORT_MAX)} games. Split it into smaller sheets and import each one.`;
    }
    return null;
};
