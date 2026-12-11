import { useEffect, useRef, useState, type RefObject } from "react";
import { mayDrag, readGesture, shouldDismiss } from "../lib/sheetDrag";

/** The grab bar's mark, so a drag from it counts whatever is scrolled. */
export const SHEET_HANDLE = "data-sheet-handle";

/**
 * A bottom sheet that follows a finger down and lets go of the page, as a
 * phone's own do. `offset` is how far it's been pulled; `settling` is set
 * while it springs back, for the transition. Touch events, not pointer
 * ones: the browser takes a pointer over for scrolling, and a drag has to
 * be able to stop that.
 */
export const useSheetDrag = (
    panelRef: RefObject<HTMLElement | null>,
    { enabled, onDismiss }: { enabled: boolean; onDismiss: () => void }
) => {
    const [offset, setOffset] = useState(0);
    const [settling, setSettling] = useState(false);
    const dismiss = useRef(onDismiss);
    useEffect(() => {
        dismiss.current = onDismiss;
    });

    useEffect(() => {
        const panel = panelRef.current;
        if (!enabled || !panel) return;

        let start: { x: number; y: number; at: number } | null = null;
        let gesture: ReturnType<typeof readGesture> = "undecided";
        let distance = 0;

        const onStart = (event: TouchEvent) => {
            const touch = event.touches[0];
            const target = event.target as Element | null;
            start = null;
            if (event.touches.length !== 1 || !touch) return;
            const fromHandle = !!target?.closest(`[${SHEET_HANDLE}]`);
            if (!mayDrag(target, { fromHandle, scrollTop: panel.scrollTop }))
                return;
            start = { x: touch.clientX, y: touch.clientY, at: Date.now() };
            gesture = "undecided";
            distance = 0;
            setSettling(false);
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
            distance = Math.max(0, dy);
            setOffset(distance);
        };

        const onEnd = () => {
            if (!start) return;
            const began = start.at;
            start = null;
            if (gesture !== "drag") return;
            if (
                shouldDismiss({
                    distance,
                    height: panel.offsetHeight,
                    ms: Date.now() - began,
                })
            ) {
                // It leaves from where it was let go.
                dismiss.current();
                return;
            }
            setSettling(true);
            setOffset(0);
        };

        panel.addEventListener("touchstart", onStart, { passive: true });
        panel.addEventListener("touchmove", onMove, { passive: false });
        panel.addEventListener("touchend", onEnd);
        panel.addEventListener("touchcancel", onEnd);
        return () => {
            panel.removeEventListener("touchstart", onStart);
            panel.removeEventListener("touchmove", onMove);
            panel.removeEventListener("touchend", onEnd);
            panel.removeEventListener("touchcancel", onEnd);
        };
    }, [enabled, panelRef]);

    return { offset, settling };
};
