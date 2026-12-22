import type { QueryClient } from "@tanstack/react-query";

/** An order on screen but not yet sent. */
export interface WaitingOrder {
    /** The list that made it: its next move replaces this one. */
    owner: object;
    send: () => void;
    drop: () => void;
}

export interface OrderScope {
    /** How many moves there have been, to tell the last one's answer. */
    moves: number;
    waiting: WaitingOrder | null;
    saving: Promise<unknown>;
}

const scopes = new WeakMap<QueryClient, Map<string, OrderScope>>();

/* By list rather than by component: a tier list's page and its board save
   the same games through different hooks, and have to know of each other. */
export const orderScope = (client: QueryClient, scope: string): OrderScope => {
    const all = scopes.get(client) ?? new Map<string, OrderScope>();
    scopes.set(client, all);
    const mine = all.get(scope) ?? {
        moves: 0,
        waiting: null,
        saving: Promise.resolve(),
    };
    all.set(scope, mine);
    return mine;
};

/** The caller's wishlist: one order, whoever's page it's on. */
export const WISHLIST_ORDER = "wishlist-order";

/**
 * Sends any order still waiting and resolves once it's in, saved or not. For
 * a change to what the list holds: an order is saved whole, so one landing
 * after a game was added would take it out again.
 */
export const orderSaved = async (
    client: QueryClient,
    scope: string
): Promise<void> => {
    const mine = orderScope(client, scope);
    mine.waiting?.send();
    await mine.saving;
};
