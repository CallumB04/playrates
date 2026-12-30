/* The game the welcome picked for them, as the log it's on. Kept so coming
   back to pick again puts it back, rather than leaving two being played. */

const KEY = "pr_welcome_spun";

export const noteSpun = (logId: number): void => {
    try {
        sessionStorage.setItem(KEY, String(logId));
    } catch {
        // Private browsing: they'd have both, and can change either.
    }
};

export const hasSpun = (): boolean => {
    try {
        return sessionStorage.getItem(KEY) !== null;
    } catch {
        return false;
    }
};

/** The log, once: asked again, there's nothing left to put back. */
export const takeSpun = (): number | null => {
    try {
        const logId = Number(sessionStorage.getItem(KEY));
        sessionStorage.removeItem(KEY);
        return logId || null;
    } catch {
        return null;
    }
};
