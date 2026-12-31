import { dayKey } from "./plot";

/** The same thing over and over, as one. */
export interface Gathered<T> {
    /** Newest first. */
    items: T[];
    /** What's been loaded ran out before its day did, so there may be more
     *  of it further back. */
    more: boolean;
}

/**
 * Newest-first items with the repeats in one day brought together, each run
 * where its newest item stood.
 */
export const gather = <T>(
    items: T[],
    at: (item: T) => string,
    keyOf: (item: T) => string,
    hasMore = false,
    /** Something that always loads with the rest of its run. */
    whole: (item: T) => boolean = () => false
): Gathered<T>[] => {
    const day = (item: T) => dayKey(new Date(at(item)));
    const lastDay = items.length > 0 ? day(items.at(-1)!) : null;
    const runs = new Map<string, Gathered<T>>();
    for (const item of items) {
        const on = day(item);
        const key = `${on}|${keyOf(item)}`;
        const run = runs.get(key);
        if (run) run.items.push(item);
        else
            runs.set(key, {
                items: [item],
                more: hasMore && on === lastDay && !whole(item),
            });
    }
    return [...runs.values()];
};

/** "18", or "40+" where there may be more than have loaded. */
export const runCount = ({ items, more }: Gathered<unknown>): string =>
    `${items.length.toLocaleString("en-GB")}${more ? "+" : ""}`;
