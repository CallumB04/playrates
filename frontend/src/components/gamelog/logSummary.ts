import { toPlainText } from "@playrates/shared";
import { parseHours } from "../../lib/parseHours";
import { formatDate, formatHours, formatPercent } from "../../lib/format";
import {
    achievementFraction,
    fieldsFor,
    type LogDraft,
} from "./logEditorReducer";

/** The first words of a review, for the row it opens from. Null for none. */
export const reviewLine = (draft: LogDraft): string | null =>
    (draft.reviewDoc &&
        toPlainText(draft.reviewDoc)
            .split("\n")
            .find((line) => line.trim())
            ?.trim()) ||
    null;

/** What's in the details, for the row they open from: "PS5 · 41h · 64%".
 *  Null with nothing in them. */
export const detailsLine = (
    draft: LogDraft,
    consoleName: string | null
): string | null => {
    const fields = fieldsFor(draft.status);
    const hours = parseHours(draft.hoursPlayed);
    const done = achievementFraction(draft);
    const ended = fields.has("finishDate") && draft.finishDate;
    const parts = [
        consoleName,
        hours !== null && !Number.isNaN(hours) && formatHours(hours),
        done !== null && formatPercent(done),
    ].filter(Boolean);
    const date = ended
        ? `finished ${formatDate(draft.finishDate)}`
        : draft.startDate && `started ${formatDate(draft.startDate)}`;
    // A fourth would run out of the row.
    if (date && parts.length < 3) parts.push(date);
    if (parts.length > 0) return parts.join(" · ");
    const toBeat = parseHours(draft.hoursToBeat);
    return toBeat ? `${formatHours(toBeat)} to beat` : null;
};
