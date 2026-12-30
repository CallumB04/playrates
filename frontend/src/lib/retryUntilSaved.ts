import { ApiError } from "../api/client";

/** Waits between tries, the last repeated until it saves. */
export const RETRY_MS = [2000, 5000, 15_000, 60_000];

const trying = new Set<string>();

/** A refusal no retry will change: signed out, or the thing has gone. */
export const isFinal = (error: unknown) =>
    error instanceof ApiError &&
    (error.status === 401 ||
        error.status === 403 ||
        error.status === 404 ||
        error.status === 409 ||
        error.status === 422);

/**
 * Sends `send` until it goes through, for a flag whose loss would replay a
 * whole-screen moment. One at a time per `key`: asked again while trying,
 * it leaves the try already on its way.
 */
export const retryUntilSaved = (
    key: string,
    send: () => Promise<unknown>
): void => {
    if (trying.has(key)) return;
    trying.add(key);
    let attempt = 0;
    const go = () => {
        send().then(
            () => trying.delete(key),
            (error: unknown) => {
                if (isFinal(error)) {
                    trying.delete(key);
                    return;
                }
                const wait = RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)];
                attempt += 1;
                setTimeout(go, wait);
            }
        );
    };
    go();
};

/** For tests. */
export const resetRetries = () => trying.clear();
