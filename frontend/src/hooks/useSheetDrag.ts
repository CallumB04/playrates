import { useEffect, useRef, type RefObject } from "react";
import {
    mayDrag,
    readGesture,
    releaseSpeed,
    shouldDismiss,
} from "../lib/sheetDrag";

/** The grab bar's mark, so a drag from it counts whatever is scrolled. */
export const SHEET_HANDLE = "data-sheet-handle";

const SETTLE = "var(--sheet-settle) var(--ease-sheet)";

/* Where the sheet is now, mid-settle included, so a finger that catches it
   on its way back takes it from there rather than from the top. */
const currentOffset = (panel: HTMLElement): number => {
    const { transform } = getComputedStyle(panel);
    if (!transform || transform === "none") return 0;
    const match = /matrix\((?:[^,]+,){5}\s*([-\d.]+)\)/.exec(transform);
    return match ? Math.max(0, Number(match[1])) : 0;
};

/**
 * A bottom sheet that follows a finger down and lets go of the page, as a
 * phone's own do. Touch events, not pointer ones: the browser takes a
 * pointer over for scrolling, and a drag has to be able to stop that.
 *
 * It moves the sheet and dims the veil behind it straight on the elements:
 * a render on every touchmove is what made it stutter.
 */
export const useSheetDrag = (
    panelRef: RefObject<HTMLElement | null>,
    veilRef: RefObject<HTMLElement | null>,
    {
        enabled,
        onDismiss,
    }: {
        enabled: boolean;
        /** False when it won't go yet (it's asking first): the sheet springs
         *  back rather than leaving. */
        onDismiss: () => boolean | void;
    }
) => {
    const dismiss = useRef(onDismiss);
    useEffect(() => {
        dismiss.current = onDismiss;
    });

    useEffect(() => {
        const panel = panelRef.current;
        if (!enabled || !panel) return;

        let start: { x: number; y: number } | null = null;
        let gesture: ReturnType<typeof readGesture> = "undecided";
        let from = 0;
        let distance = 0;
        let samples: { y: number; at: number }[] = [];

        const place = (y: number, settle: boolean) => {
            const veil = veilRef.current;
            panel.style.transition = settle ? `transform ${SETTLE}` : "none";
            panel.style.transform = `translateY(${y}px)`;
            if (!veil) return;
            veil.style.transition = settle ? `opacity ${SETTLE}` : "none";
            // The page comes back into view as the sheet goes; the sheet
            // itself stays solid.
            veil.style.opacity = y
                ? String(1 - Math.min(1, y / Math.max(1, panel.offsetHeight)))
                : "";
        };

        const onStart = (event: TouchEvent) => {
            const touch = event.touches[0];
            const target = event.target as Element | null;
            start = null;
            if (event.touches.length !== 1 || !touch) return;
            const fromHandle = !!target?.closest(`[${SHEET_HANDLE}]`);
            if (!mayDrag(target, { fromHandle, scrollTop: panel.scrollTop }))
                return;
            start = { x: touch.clientX, y: touch.clientY };
            gesture = "undecided";
            from = currentOffset(panel);
            distance = from;
            samples = [{ y: from, at: Date.now() }];
            if (from) place(from, false);
        };

        const onMove = (event: TouchEvent) => {
            const touch = event.touches[0];
            if (!start || !touch) return;
            const dx = touch.clientX - start.x;
            const dy = touch.clientY - start.y;
            if (gesture === "undecided") {
                gesture = readGesture(dx, dy);
                if (gesture === "other") start = null;
                if (gesture !== "drag") return;
            }
            // The page stays put under a sheet being pulled.
            if (event.cancelable) event.preventDefault();
            distance = Math.max(0, from + dy);
            const at = Date.now();
            samples.push({ y: distance, at });
            if (samples.length > 12) samples.shift();
            place(distance, false);
        };

        const onEnd = () => {
            if (!start) return;
            start = null;
            if (gesture !== "drag") return;
            if (
                shouldDismiss({
                    distance,
                    height: panel.offsetHeight,
                    speed: releaseSpeed(samples, Date.now()),
                })
            ) {
                // It leaves from where it was let go: the exit animation
                // starts from the transform left on it.
                panel.style.transition = "none";
                if (veilRef.current) veilRef.current.style.transition = "none";
                if (dismiss.current() !== false) return;
            }
            place(0, true);
        };

        // Once back, the sheet holds no transform of its own, so the
        // stylesheet's animations own it again.
        const onSettled = (event: TransitionEvent) => {
            if (event.target !== panel || start) return;
            if (panel.style.transform !== "translateY(0px)") return;
            panel.style.transform = "";
            panel.style.transition = "";
        };

        panel.addEventListener("touchstart", onStart, { passive: true });
        panel.addEventListener("touchmove", onMove, { passive: false });
        panel.addEventListener("touchend", onEnd);
        panel.addEventListener("touchcancel", onEnd);
        panel.addEventListener("transitionend", onSettled);
        return () => {
            panel.removeEventListener("touchstart", onStart);
            panel.removeEventListener("touchmove", onMove);
            panel.removeEventListener("touchend", onEnd);
            panel.removeEventListener("touchcancel", onEnd);
            panel.removeEventListener("transitionend", onSettled);
        };
    }, [enabled, panelRef, veilRef]);
};
