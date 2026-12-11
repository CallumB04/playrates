/** How far a finger moves before it counts as a drag rather than a tap. */
export const DRAG_SLOP = 8;

/* Past a quarter of the sheet, or a flick, it goes; anything less and it
   springs back, as a phone's own sheets do. */
const DISTANCE = 0.25;
const FLICK = 0.5; // px per ms

/* Where a drag can't start: these take a finger for themselves. */
const OWN_GESTURE =
    'input, textarea, select, [contenteditable="true"], [role="slider"], [data-sheet-drag="off"]';

/** Whether a touch here may become a drag of the sheet. From the grab bar
 *  always; anywhere else only with the sheet scrolled to its top, so a
 *  drag down scrolls the content back first, and never from a field. */
export const mayDrag = (
    target: Element | null,
    { fromHandle, scrollTop }: { fromHandle: boolean; scrollTop: number }
): boolean => {
    if (fromHandle) return true;
    if (scrollTop > 0) return false;
    return !target?.closest(OWN_GESTURE);
};

/** What a finger's first real movement makes of the touch: a drag of the
 *  sheet only when it goes down more than across. Undecided while it's
 *  still within the slop. */
export const readGesture = (
    dx: number,
    dy: number
): "drag" | "other" | "undecided" => {
    if (Math.abs(dx) < DRAG_SLOP && Math.abs(dy) < DRAG_SLOP)
        return "undecided";
    return dy > 0 && dy > Math.abs(dx) ? "drag" : "other";
};

/* How far back a flick's speed is read from. The whole drag's average
   missed a slow pull ending in a flick, and counted one that stopped. */
const FLICK_WINDOW = 100; // ms

/** How fast the finger was going as it let go, in px per ms down, from
 *  where it was over the last moments. Nought if it had come to rest. */
export const releaseSpeed = (
    samples: readonly { y: number; at: number }[],
    now: number
): number => {
    const last = samples[samples.length - 1];
    if (!last || now - last.at > FLICK_WINDOW) return 0;
    const first = samples.find((s) => last.at - s.at <= FLICK_WINDOW) ?? last;
    const ms = last.at - first.at;
    return ms > 0 ? (last.y - first.y) / ms : 0;
};

/** Whether letting go here closes the sheet. */
export const shouldDismiss = ({
    distance,
    height,
    speed,
}: {
    distance: number;
    height: number;
    speed: number;
}): boolean =>
    distance > height * DISTANCE || (distance > DRAG_SLOP * 2 && speed > FLICK);
