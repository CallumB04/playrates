import type { AdminWrapped } from "@playrates/shared";

/** Where the year's Wrapped stands for the admin: sent, ready to send, or
 *  not open yet so it can't be. */
export type WrappedState = "sent" | "ready" | "early";

export const wrappedState = (w: AdminWrapped): WrappedState =>
    w.sentAt ? "sent" : w.open ? "ready" : "early";
