import { createLucideIcon } from "lucide-react";

/**
 * The status icons, drawn solid: an outline is lost over box art, where a
 * solid shape reads at 14px.
 * Each has a silhouette of its own, so none leans on its colour.
 */
const solid = { fill: "currentColor" };

export const CheckMark = createLucideIcon("check-mark", [
    ["path", { d: "M20 6 9 17l-5-5", strokeWidth: 3.5, key: "tick" }],
]);

export const PlayMark = createLucideIcon("play-mark", [
    [
        "path",
        {
            ...solid,
            d: "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",
            key: "play",
        },
    ],
]);

export const PauseMark = createLucideIcon("pause-mark", [
    [
        "rect",
        { ...solid, x: 5, y: 4, width: 4, height: 16, rx: 1, key: "left" },
    ],
    [
        "rect",
        { ...solid, x: 15, y: 4, width: 4, height: 16, rx: 1, key: "right" },
    ],
]);

/** Switched off for good, where a shelved game is only paused. */
export const PowerMark = createLucideIcon("power-mark", [
    ["path", { d: "M12 2.5v9", strokeWidth: 3.5, key: "line" }],
    [
        "path",
        { d: "M17.6 6.6a8 8 0 1 1-11.2 0", strokeWidth: 3.5, key: "ring" },
    ],
]);

export const FlagMark = createLucideIcon("flag-mark", [
    [
        "path",
        {
            ...solid,
            d: "M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528",
            key: "flag",
        },
    ],
]);

export const TrophyMark = createLucideIcon("trophy-mark", [
    [
        "path",
        {
            ...solid,
            d: "M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z",
            key: "cup",
        },
    ],
    [
        "path",
        {
            d: "M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3",
            key: "right",
        },
    ],
    [
        "path",
        {
            d: "M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3",
            key: "left",
        },
    ],
    ["path", { ...solid, d: "M12 15v6M7 21h10", strokeWidth: 3, key: "foot" }],
]);

export const HeartMark = createLucideIcon("heart-mark", [
    [
        "path",
        {
            ...solid,
            d: "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5",
            key: "heart",
        },
    ],
]);

export const BookmarkMark = createLucideIcon("bookmark-mark", [
    [
        "path",
        {
            ...solid,
            d: "M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z",
            key: "bookmark",
        },
    ],
]);
