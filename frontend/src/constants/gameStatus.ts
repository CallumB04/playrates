import type { LucideIcon } from "lucide-react";
import {
    BookmarkMark,
    CheckMark,
    FlagMark,
    HeartMark,
    PauseMark,
    PlayMark,
    PowerMark,
    TrophyMark,
} from "./statusMarks";

/** Game log statuses and their presentation. */

/** Top-level status of a game log. */
export const GAME_STATUSES = [
    "played",
    "playing",
    "backlog",
    "wishlist",
] as const;

export type GameStatus = (typeof GAME_STATUSES)[number];

/** Further detail, only meaningful when the status is "played". */
export const PLAYED_STATUSES = [
    "finished",
    "mastered",
    "shelved",
    "retired",
] as const;

export type PlayedStatus = (typeof PLAYED_STATUSES)[number];

/** Any status that can be displayed as a badge. */
export type DisplayStatus = GameStatus | PlayedStatus;

export interface StatusPresentation {
    /** Always rendered as real text. Hue is never the only channel. */
    label: string;
    /** The non-colour channel, drawn solid. No two statuses share one. */
    mark: LucideIcon;
    /** One line on what the state means, for pickers that have room. */
    hint: string;
    /** Border, background and text, as complete literal classes. */
    chip: string;
    /** The icon's own tone, which differs from the label's. */
    markTone: string;
    /** Its own colour through and through, for the one chosen, with the ink
     *  that reads on it: deep enough for white in both themes. Gold only
     *  looks gold when it's bright, so its words carry a shadow too. */
    fill: string;
    /** The solid hue, for bars, tab edges and dots. */
    accent: string;
    /** The mark's tone over box art. The chip hues wash out on a photograph,
     *  so this is the light end of each ramp against a scrim. */
    onMediaTone: string;
}

/** Eight states, each with its own hue, icon and word, so no single channel
 *  ever carries a distinction alone. */
export const STATUS_PRESENTATION: Record<DisplayStatus, StatusPresentation> = {
    played: {
        label: "Played",
        mark: CheckMark,
        hint: "Played",
        chip: "border-status-played bg-status-played-quiet text-content",
        markTone: "text-status-played",
        fill: "bg-action text-white",
        accent: "bg-status-played",
        onMediaTone: "text-[#c9bcff]",
    },
    playing: {
        label: "Playing",
        mark: PlayMark,
        hint: "Playing now",
        chip: "border-status-playing bg-status-playing-quiet text-content",
        markTone: "text-status-playing",
        fill: "bg-[#c2410c] text-white",
        accent: "bg-status-playing",
        onMediaTone: "text-[#ffc08a]",
    },
    backlog: {
        label: "Backlog",
        mark: BookmarkMark,
        hint: "Not started",
        chip: "border-status-backlog bg-status-backlog-quiet text-content",
        markTone: "text-status-backlog",
        fill: "bg-[#0e7490] text-white",
        accent: "bg-status-backlog",
        onMediaTone: "text-[#a5f3fc]",
    },
    wishlist: {
        label: "Wishlist",
        mark: HeartMark,
        hint: "Want to play",
        chip: "border-status-wishlist bg-status-wishlist-quiet text-content",
        markTone: "text-status-wishlist",
        fill: "bg-[#db2777] text-white",
        accent: "bg-status-wishlist",
        onMediaTone: "text-[#fbcfe8]",
    },
    finished: {
        label: "Finished",
        mark: FlagMark,
        hint: "Reached the end",
        chip: "border-status-finished bg-status-finished-quiet text-content",
        markTone: "text-status-finished",
        fill: "bg-[#047857] text-white",
        accent: "bg-status-finished",
        onMediaTone: "text-[#a7f3d0]",
    },
    mastered: {
        label: "Mastered",
        mark: TrophyMark,
        hint: "100% done",
        chip: "border-status-mastered bg-status-mastered-quiet text-content",
        markTone: "text-status-mastered",
        fill: "bg-(image:--status-mastered-fill) text-white text-shadow-[0_1px_2px_rgb(70_45_0/0.55)]",
        accent: "bg-status-mastered bg-(image:--status-mastered-fill)",
        onMediaTone: "text-[#ffdf5e]",
    },
    shelved: {
        label: "Shelved",
        mark: PauseMark,
        hint: "Might go back",
        chip: "border-status-shelved bg-status-shelved-quiet text-content",
        markTone: "text-status-shelved",
        fill: "bg-[#475569] text-white",
        accent: "bg-status-shelved",
        onMediaTone: "text-[#cbd5e1]",
    },
    retired: {
        label: "Retired",
        mark: PowerMark,
        hint: "Done with it",
        chip: "border-status-retired bg-status-retired-quiet text-content",
        markTone: "text-status-retired",
        fill: "bg-[#b91c1c] text-white",
        accent: "bg-status-retired",
        onMediaTone: "text-[#fecaca]",
    },
};

export const isDisplayStatus = (value: string): value is DisplayStatus =>
    value in STATUS_PRESENTATION;

/** The status to show for a log — the substatus wins where there is one. */
export const displayStatusFor = (
    status: GameStatus,
    playedStatus: PlayedStatus | null | undefined
): DisplayStatus =>
    status === "played" && playedStatus ? playedStatus : status;
