/* Where someone was heading when they signed up. Kept on the device, as the
   confirmation email or Google brings them back to a page with no memory of
   it. A day is long enough to find the email. */
const KEY = "pr_joined_from";
const KEPT_MS = 24 * 60 * 60 * 1000;

/** Nowhere in particular, so not worth being sent back to. */
const NOWHERE = /^\/($|\?|join|login|welcome|settings|me($|\/)|reset-password)/;

export const rememberJoinedFrom = (path: string): void => {
    if (NOWHERE.test(path)) return;
    try {
        localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
    } catch {
        // Private browsing: they finish on their profile instead.
    }
};

export const joinedFrom = (): string | null => {
    try {
        const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as {
            path?: unknown;
            at?: unknown;
        } | null;
        // This site only: "//evil.example" is a path to somewhere else.
        return typeof kept?.path === "string" &&
            /^\/(?!\/)/.test(kept.path) &&
            typeof kept.at === "number" &&
            Date.now() - kept.at < KEPT_MS
            ? kept.path
            : null;
    } catch {
        return null;
    }
};

export const forgetJoinedFrom = (): void => {
    try {
        localStorage.removeItem(KEY);
    } catch {
        // Nothing was kept.
    }
};
