/** Whether the browser says there's no connection. Only a "no" is trusted:
 *  a "yes" can be a network that goes nowhere, which a request finds out. */
export const isOffline = (): boolean =>
    typeof navigator !== "undefined" && navigator.onLine === false;

/** What anything tried while offline says, wherever it was tried. */
export const OFFLINE_CHANGE_MESSAGE =
    "You’re offline, so that didn’t go through. Changes are off until you’re back online.";

/** What a log button says while offline, instead of opening the editor. */
export const OFFLINE_LOGGING_MESSAGE =
    "You’re offline. Logging is off until you’re back online.";
