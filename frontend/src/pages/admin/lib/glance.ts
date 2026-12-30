import {
    WRAPPED_OPENS_DAY,
    type AdminGlance,
    type AdminHealth,
} from "@playrates/shared";
import { formatCount } from "../../../lib/format";
import { megabytes, share } from "./adminFormat";

/** A figure from another view, as the overview shows it. */
export interface Tile {
    value: string;
    note?: string;
    /** The note is something gone wrong. */
    bad?: boolean;
}

const UNKNOWN: Tile = { value: "–" };

export const databaseTile = (health: AdminHealth | undefined): Tile => {
    const size = health?.database.size;
    if (!size) return UNKNOWN;
    return {
        value: share(size.bytes, size.limit),
        note: `of ${megabytes(size.limit)}`,
    };
};

/** Against PlayRates' own cap, as what's left of Resend's isn't ours. */
export const emailTile = (
    glance: AdminGlance | undefined,
    cap: number
): Tile => {
    if (!glance) return UNKNOWN;
    const { sent, capped, failed } = glance.emails;
    const value = formatCount(sent);
    if (failed > 0)
        return { value, note: `${formatCount(failed)} failed`, bad: true };
    if (capped > 0)
        return { value, note: `${formatCount(capped)} held back`, bad: true };
    return { value, note: `of ${formatCount(cap)} in 24 hours` };
};

export const announcementTile = (glance: AdminGlance | undefined): Tile => {
    const sent = glance?.announcement;
    if (!glance) return UNKNOWN;
    if (!sent) return { ...UNKNOWN, note: "None sent yet" };
    return {
        value: share(sent.readCount, sent.recipientCount),
        note: `${formatCount(sent.readCount)} of ${formatCount(sent.recipientCount)} read it`,
    };
};

export const wrappedTile = (
    wrapped: NonNullable<AdminGlance["wrapped"]>
): Tile => {
    if (!wrapped.published)
        return { value: `${WRAPPED_OPENS_DAY} Dec`, note: "is when it opens" };
    return {
        value: formatCount(wrapped.opened),
        // Not counted until v1.2.2, a week after 2026's went out.
        note: wrapped.year === 2026 ? "opened since v1.2.2" : "opened",
    };
};
