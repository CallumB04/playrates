import type { QueryClient } from "@tanstack/react-query";
import type { GameLogSummary } from "@playrates/shared";

interface PendingAdd {
    summary: GameLogSummary;
    saved: Promise<unknown>;
}

const adds = new WeakMap<QueryClient, Map<number, PendingAdd>>();

/** Games added in one tap whose save hasn't come back, by id. */
export const pendingAdds = (client: QueryClient): Map<number, PendingAdd> => {
    const mine = adds.get(client) ?? new Map<number, PendingAdd>();
    adds.set(client, mine);
    return mine;
};

/** What the server says is logged, and what's still on its way there: a
 *  refresh set off by one game would otherwise offer the next one again. */
export const withPendingAdds = (
    client: QueryClient,
    logs: GameLogSummary[]
): GameLogSummary[] => [
    ...logs,
    ...[...pendingAdds(client).values()]
        .map((add) => add.summary)
        .filter((add) => !logs.some((log) => log.gameId === add.gameId)),
];

/** Resolves once a game being added is in, or has failed. Read sooner, it
 *  looks unlogged, and the editor would log it a second time. */
export const addSettled = async (
    client: QueryClient,
    gameId: number
): Promise<void> => {
    await pendingAdds(client)
        .get(gameId)
        ?.saved.catch(() => undefined);
};
