const TICK_MS = 100;
/** A tick this late means the page was busy. */
const LATE_MS = 40;
const QUIET_TICKS = 6;
/** By now they've moved on, so a flourish would only distract. */
const GIVE_UP_MS = 10_000;

/**
 * Runs something once the page has been quiet for a moment, for an animation
 * that would stutter while it's still loading. `whenIdle` isn't enough: it
 * takes the first gap, with more work right behind it. Returns a cancel.
 */
export const whenSettled = (run: () => void): (() => void) => {
    const start = performance.now();
    let last = start;
    let quiet = 0;
    const timer = setInterval(() => {
        const now = performance.now();
        const onTime = now - last <= TICK_MS + LATE_MS;
        quiet = onTime && document.readyState === "complete" ? quiet + 1 : 0;
        last = now;
        if (quiet >= QUIET_TICKS) {
            clearInterval(timer);
            run();
        } else if (now - start > GIVE_UP_MS) {
            clearInterval(timer);
        }
    }, TICK_MS);
    return () => clearInterval(timer);
};
