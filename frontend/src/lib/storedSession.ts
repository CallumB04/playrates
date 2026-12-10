import type { Session } from "@supabase/auth-js";

/**
 * The sign-in Supabase keeps on the device, read as it is. For when the
 * device is offline and the sign-in can't be refreshed: whose saved data
 * to show, and that they're still signed in. Nothing is sent with it.
 */
export const readStoredSession = (): Session | null => {
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !/^sb-.+-auth-token$/.test(key)) continue;
            const value = JSON.parse(localStorage.getItem(key) ?? "null") as
                (Partial<Session> & { user?: { id?: unknown } }) | null;
            if (
                value &&
                typeof value.access_token === "string" &&
                typeof value.user?.id === "string"
            ) {
                return value as Session;
            }
        }
    } catch {
        // Storage off, or something else under the key: no sign-in kept.
    }
    return null;
};
