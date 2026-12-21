import type { AdminWrapped } from "@playrates/shared";

/** Where the year's Wrapped stands for the admin: published, ready to
 *  publish, or too early to. */
export type WrappedState = "published" | "ready" | "early";

export const wrappedState = (w: AdminWrapped): WrappedState =>
    w.publishedAt ? "published" : w.open ? "ready" : "early";
