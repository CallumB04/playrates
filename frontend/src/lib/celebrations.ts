import { useSyncExternalStore } from "react";

/* For this device, like the theme: how loud a level or some XP is. */
const KEY = "pr_quiet_celebrations";

const listeners = new Set<() => void>();

const read = (): boolean => {
    try {
        return localStorage.getItem(KEY) === "1";
    } catch {
        return false;
    }
};

export const setQuietCelebrations = (quiet: boolean): void => {
    try {
        if (quiet) localStorage.setItem(KEY, "1");
        else localStorage.removeItem(KEY);
    } catch {
        // Private browsing: it lasts as long as the tab.
    }
    listeners.forEach((listener) => listener());
};

/** Quieter: a new level is a toast rather than a popup, and XP goes
 *  unsaid unless a badge came with it. */
export const useQuietCelebrations = (): boolean =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        read,
        () => false
    );
