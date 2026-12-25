import type { PickCandidate } from "@playrates/shared";

/** The platforms the backlog is logged on, each once. */
export const backlogPlatforms = (pool: PickCandidate[]): string[] => [
    ...new Set(
        pool.flatMap((c) =>
            (c.backlogLogs ?? []).flatMap((log) => log.system ?? [])
        )
    ),
];

/**
 * The draw with its backlog narrowed to some platforms; none is all of it.
 * A list was chosen by hand, so its games stay whatever they're on. One on
 * the backlog for two platforms goes by the log that was asked for.
 */
export const onPlatforms = (
    pool: PickCandidate[],
    platforms: string[]
): PickCandidate[] => {
    if (platforms.length === 0) return pool;
    return pool.flatMap((candidate) => {
        const [first, ...rest] = (candidate.backlogLogs ?? []).filter(
            (log) => log.system !== null && platforms.includes(log.system)
        );
        if (first) {
            const log = rest.reduce(
                (best, next) =>
                    (next.hype ?? 0) > (best.hype ?? 0) ? next : best,
                first
            );
            return { ...candidate, hype: log.hype, backlogLogId: log.id };
        }
        const sources = candidate.sources.filter((s) => s.kind === "list");
        return sources.length > 0 ? { ...candidate, sources } : [];
    });
};
