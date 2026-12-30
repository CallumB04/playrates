/* The welcome ends on the bell: the first page after it opens with the
   notifications up, where a newcomer's own are waiting. */

const KEY = "pr_open_bell";

const HELD = "held";
const listeners = new Set<() => void>();

const set = (value: string): void => {
    try {
        sessionStorage.setItem(KEY, value);
    } catch {
        // Private browsing: the count on the bell still says.
    }
};

export const askForBell = (): void => set("1");

/** Leaving the welcome for a pop-up of its own: one thing at a time, so the
 *  bell waits for that to close. */
export const holdBell = (): void => set(HELD);

/** That pop-up has closed. Nothing if the bell wasn't waiting on it. */
export const releaseBell = (): void => {
    try {
        if (sessionStorage.getItem(KEY) !== HELD) return;
    } catch {
        return;
    }
    askForBell();
    listeners.forEach((listener) => listener());
};

export const onBellReleased = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const bellAsked = (): boolean => {
    try {
        return sessionStorage.getItem(KEY) === "1";
    } catch {
        return false;
    }
};

export const bellOpened = (): void => {
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        // As above.
    }
};
