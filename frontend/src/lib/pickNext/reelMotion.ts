/** How much bigger the cover between the marks stands than the rest. */
export const UNDER = 1.4;

/** How long the reel runs, and how it slows: fast off the mark, then a
 *  long crawl past the last few covers. */
export const SPIN_MS = 4600;
/** Stopped a little off the middle, it glides on to it. */
export const SNAP_MS = 420;
/** The pause on the pick before its art comes up. */
export const HOLD_MS = 550;

/** Where the strip is, in covers: which one is in the middle, and how far
 *  past it. */
export const placeAt = (
    ms: number,
    from: number,
    /** Where the run slows to a stop, a little off the pick. */
    stop: number,
    to: number
): number => {
    if (ms < SPIN_MS) return from + (stop - from) * ease(ms / SPIN_MS, 3.6);
    const snap = Math.min(1, (ms - SPIN_MS) / SNAP_MS);
    return stop + (to - stop) * ease(snap, 4);
};

const ease = (t: number, power: number) => 1 - (1 - Math.max(0, t)) ** power;

/** The strip's own place, in the covers' width and gap, so it needs no
 *  measuring and holds through a resize. */
export const stripAt = (place: number): string =>
    `translateX(calc(${-place} * (var(--w) + var(--gap)) - var(--w) / 2))`;

/** One cover as the strip passes: bigger the nearer the middle, with the
 *  others moved aside to make room for it. */
export const coverAt = (index: number, place: number) => {
    const away = index - place;
    const near = Math.max(0, 1 - Math.abs(away));
    const aside = Math.max(-1, Math.min(1, away)) * ((UNDER - 1) / 2) * 100;
    return {
        transform: `translateX(${aside.toFixed(2)}%) scale(${(1 + (UNDER - 1) * near).toFixed(3)})`,
        opacity: (0.6 + 0.4 * near).toFixed(2),
        zIndex: near > 0.5 ? "1" : "0",
    };
};
