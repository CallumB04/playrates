import type { PatchNoteKind } from "@playrates/shared";

interface KindTone {
    /** Its heading. */
    ink: string;
    /** The bullet before each of its changes. */
    bullet: string;
}

/** Each kind of change in a colour of its own, so a release reads by its
 *  sections at a glance; the heading's words say it too. */
export const KIND_TONES: Record<PatchNoteKind, KindTone> = {
    feature: { ink: "text-brand-text", bullet: "before:bg-brand-text" },
    improvement: { ink: "text-info", bullet: "before:bg-info" },
    fix: { ink: "text-success", bullet: "before:bg-success" },
    removed: { ink: "text-warning", bullet: "before:bg-warning" },
    other: { ink: "text-content-muted", bullet: "before:bg-content-muted" },
};
