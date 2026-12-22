import {
    groupedItems,
    PATCH_NOTE_GROUP_NAMES,
    type CommunityMessage,
    type PatchNoteItem,
} from "@playrates/shared";
import { isMajorRelease, splitReleaseTitle } from "./releaseTitle";

export interface Chapter {
    major: CommunityMessage;
    /** The small releases on it, newest first. */
    patches: CommunityMessage[];
}

const versionOf = (message: CommunityMessage) =>
    message.patchNote
        ? splitReleaseTitle(message.patchNote.title).version
        : null;

/** The thread as chapters, newest first: a big release (v1.2) and the small
 *  ones that came after it (v1.2.1). Messages come oldest first. */
export const chaptersOf = (messages: CommunityMessage[]): Chapter[] => {
    const chapters: Chapter[] = [];
    for (const message of messages) {
        const current = chapters.at(-1);
        if (!current || isMajorRelease(versionOf(message))) {
            chapters.push({ major: message, patches: [] });
        } else {
            current.patches.unshift(message);
        }
    }
    return chapters.reverse();
};

/** The release a link points at ("#message-12"), or null. */
export const linkedRelease = (hash: string): number | null => {
    const match = /^#message-(\d+)$/.exec(hash);
    return match ? Number(match[1]) : null;
};

/** How many to show, of a list drawn `step` at a time: always enough to
 *  reach the one a link points at. */
export const reaching = (shown: number, index: number): number =>
    Math.max(shown, index + 1);

/** A long release's first few changes, and what's kept back. One or two
 *  over the limit are just shown: a button costs as much room as they do. */
export const previewOf = <T extends PatchNoteItem>(
    items: T[],
    limit: number
): { shown: T[]; rest: T[] } => {
    const sorted = groupedItems(items).flatMap((group) => group.items);
    return sorted.length <= limit + 2
        ? { shown: sorted, rest: [] }
        : { shown: sorted.slice(0, limit), rest: sorted.slice(limit) };
};

/** "2 new, 5 improved, 11 fixed" */
export const tallyOf = (items: PatchNoteItem[]): string =>
    groupedItems(items)
        .map(
            ({ kind, items: of }) =>
                `${of.length} ${PATCH_NOTE_GROUP_NAMES[kind].toLowerCase()}`
        )
        .join(", ");
