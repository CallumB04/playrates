import { ApiError } from "../api/client";
import { isOffline, OFFLINE_CHANGE_MESSAGE } from "./offline";

export const RATE_LIMITED_MESSAGE =
    "That’s a lot of changes at once. Give it a minute, then try again.";

export const UNREACHABLE_MESSAGE =
    "Couldn’t reach PlayRates. Check your connection and try again.";

export const SAVE_FAILED_MESSAGE = "That didn’t save. Try again.";

const isRateLimited = (error: unknown): boolean =>
    error instanceof ApiError && error.status === 429;

/**
 * A failed change in plain words. A 429, being offline and a request that
 * never arrived each say why; anything else says `fallback`, never the
 * client's "Request failed with status code …".
 */
export const saveErrorMessage = (
    error: unknown,
    fallback = SAVE_FAILED_MESSAGE
): string => {
    if (isOffline() || (error instanceof ApiError && error.code === "offline"))
        return OFFLINE_CHANGE_MESSAGE;
    if (isRateLimited(error)) return RATE_LIMITED_MESSAGE;
    if (error instanceof ApiError && error.status === undefined)
        return UNREACHABLE_MESSAGE;
    return fallback;
};

/* A screen that says its own "Couldn’t save that" still learns why: an error
   toast raised just after a refused save takes the reason instead. */
const REASON_WINDOW_MS = 2000;

interface Failure {
    error: unknown;
    at: number;
}

let lastFailure: Failure | null = null;
let lastErrorToastAt = 0;
let listener: ((error: unknown) => void) | null = null;

/** The toasts listen here; only one place raises them. */
export const onUnhandledSaveError = (fn: (error: unknown) => void) => {
    listener = fn;
    return () => {
        if (listener === fn) listener = null;
    };
};

/** Called as a save fails, before its caller has heard. */
export const recordSaveFailure = (error: unknown, at = Date.now()) => {
    lastFailure = { error, at };
};

/**
 * Called once the caller has heard too: if it raised no error toast of its
 * own since the save failed, the default one says what happened.
 */
export const settleSaveFailure = (error: unknown, failedAt: number) => {
    if (lastErrorToastAt >= failedAt) return;
    listener?.(error);
};

/** What an error toast says, and a note that one was raised. */
export const errorToastText = <T>(text: T, now = Date.now()): T | string => {
    lastErrorToastAt = now;
    if (
        lastFailure &&
        now - lastFailure.at < REASON_WINDOW_MS &&
        isRateLimited(lastFailure.error)
    ) {
        return RATE_LIMITED_MESSAGE;
    }
    return text;
};

/** For tests: forget everything above. */
export const resetSaveErrors = () => {
    lastFailure = null;
    lastErrorToastAt = 0;
    listener = null;
};
