import { useEffect, useState } from "react";

/** How much shorter the screen gets before it's a keyboard and not the
 *  address bar coming back. */
const KEYBOARD_PX = 140;

/** The part of the screen a phone's keyboard leaves. */
export interface KeyboardView {
    top: number;
    height: number;
}

/** Browsers slide the keyboard over the page without telling the layout, so
 *  whatever is held to the foot of the screen sits underneath it. Null with
 *  no keyboard up, or while `on` is false. */
export const useKeyboardView = (on = true): KeyboardView | null => {
    const [left, setLeft] = useState<KeyboardView | null>(null);
    useEffect(() => {
        const view = window.visualViewport;
        if (!on || !view) return;
        const measure = () => {
            const up =
                window.innerHeight - view.height > KEYBOARD_PX &&
                view.scale === 1;
            const next = {
                top: Math.round(view.offsetTop),
                height: Math.round(view.height),
            };
            setLeft((was) =>
                !up
                    ? null
                    : was?.top === next.top && was.height === next.height
                      ? was
                      : next
            );
        };
        view.addEventListener("resize", measure);
        // Safari pans to the field as well as shrinking.
        view.addEventListener("scroll", measure);
        return () => {
            view.removeEventListener("resize", measure);
            view.removeEventListener("scroll", measure);
        };
    }, [on]);
    return on ? left : null;
};
