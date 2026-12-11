/**
 * A list refetched after an action taken from it, held in the order it was
 * in: what was there keeps its place, with its new data where it still has
 * some and as it was where it has gone (a game just logged, under "Hide
 * logged"), and anything new joins at the end. Nothing moves under the
 * pointer that pressed it.
 */
export const holdOrder = <T, K>(
    held: readonly T[],
    fresh: readonly T[],
    idOf: (item: T) => K
): T[] => {
    const byId = new Map(fresh.map((item) => [idOf(item), item]));
    const kept = held.map((item) => byId.get(idOf(item)) ?? item);
    const seen = new Set(held.map(idOf));
    return [...kept, ...fresh.filter((item) => !seen.has(idOf(item)))];
};
