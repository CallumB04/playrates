import { retryUntilSaved } from "../../lib/retryUntilSaved";

/* The welcome replayed for anyone whose "onboarded" save was refused, so
   finishing it is remembered here at once and saved until it sticks. */

const key = (userId: string) => `pr_onboarded:${userId}`;

export const isOnboardedLocally = (userId: string): boolean => {
    try {
        return localStorage.getItem(key(userId)) !== null;
    } catch {
        return false;
    }
};

/**
 * Remembers the welcome as finished and saves it, trying again until it
 * does. Outlives the welcome itself, which closes on the first try.
 */
export const keepOnboarded = (
    userId: string,
    send: () => Promise<unknown>
): void => {
    try {
        localStorage.setItem(key(userId), "1");
    } catch {
        // Private browsing: the retries still carry it.
    }
    retryUntilSaved(key(userId), send);
};
