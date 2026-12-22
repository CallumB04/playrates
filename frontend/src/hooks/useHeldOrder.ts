import { useState } from "react";
import { holdOrder } from "../lib/holdOrder";

/**
 * A list that holds its order through refetches, as `holdOrder` does,
 * until `resetKey` changes (a new filter, sort or page), when it takes the
 * fresh order. `items` must keep its identity between renders when unchanged.
 */
export const useHeldOrder = <T, K>(
    items: T[],
    idOf: (item: T) => K,
    resetKey: string
): T[] => {
    const [held, setHeld] = useState({ resetKey, source: items, items });
    if (held.source === items && held.resetKey === resetKey) return held.items;
    const next =
        held.resetKey === resetKey ? holdOrder(held.items, items, idOf) : items;
    setHeld({ resetKey, source: items, items: next });
    return next;
};
