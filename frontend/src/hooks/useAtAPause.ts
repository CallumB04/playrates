import { useEffect, useRef, useState } from "react";

/** A page just opened is still being read. */
export const PAUSE_AFTER_LOAD_MS = 5000;
/** A popup a beat after a click lands on the next click. */
export const PAUSE_AFTER_INPUT_MS = 2000;

/**
 * True once `active` has waited for a pause: some time after the page
 * opened and after the last click or key. Any input waits again.
 */
export const useAtAPause = (active: boolean): boolean => {
    const mountedAt = useRef(Date.now());
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        if (!active) return;
        let timer: ReturnType<typeof setTimeout>;
        const arm = (ms: number) => {
            clearTimeout(timer);
            timer = setTimeout(() => setPaused(true), ms);
        };
        const onInput = () => {
            setPaused(false);
            arm(PAUSE_AFTER_INPUT_MS);
        };
        arm(
            Math.max(
                PAUSE_AFTER_INPUT_MS,
                PAUSE_AFTER_LOAD_MS - (Date.now() - mountedAt.current)
            )
        );
        window.addEventListener("pointerdown", onInput, true);
        window.addEventListener("keydown", onInput, true);
        return () => {
            clearTimeout(timer);
            window.removeEventListener("pointerdown", onInput, true);
            window.removeEventListener("keydown", onInput, true);
        };
    }, [active]);

    return active && paused;
};
