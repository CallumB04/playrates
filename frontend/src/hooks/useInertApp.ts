import { useEffect } from "react";

/* How many want the app inert: a purchase can open over a picker, and the
   app comes back only once the last has gone, whichever order they go in. */
let holders = 0;

/**
 * Makes the app behind a popup inert while it's open: out of Tab's reach,
 * the pointer's and a screen reader's, so focus that falls to the body can't
 * wander off into a page nobody can see. Popups, menus and toasts are
 * portalled beside the app root, so they stay live.
 */
export const useInertApp = () => {
    useEffect(() => {
        const root = document.getElementById("root");
        if (!root) return;
        holders += 1;
        root.inert = true;
        return () => {
            holders -= 1;
            if (holders === 0) root.inert = false;
        };
    }, []);
};
