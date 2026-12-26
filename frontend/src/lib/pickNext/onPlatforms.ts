import type { PickCandidate } from "@playrates/shared";

/** The platforms the draw can be narrowed to, each once: what the backlog
 *  is logged on, and what the lists' games are out on. */
export const poolPlatforms = (pool: PickCandidate[]): string[] => [
    ...new Set(
        pool.flatMap((c) => [
            ...(c.backlogLogs ?? []).flatMap((log) => log.system ?? []),
            ...(c.systems ?? []),
        ])
    ),
];

/**
 * The draw narrowed to some platforms; none is all of it. A backlog game
 * goes by the platform it's logged on, and by what it's out on where the
 * log doesn't say. A list's game has no log, so it goes by what it's out
 * on too. One on the backlog twice goes by the log that was asked for.
 */
export const onPlatforms = (
    pool: PickCandidate[],
    platforms: string[]
): PickCandidate[] => {
    if (platforms.length === 0) return pool;
    return pool.flatMap((candidate) => {
        const out = (candidate.systems ?? []).some((s) =>
            platforms.includes(s)
        );
        const [first, ...rest] = (candidate.backlogLogs ?? []).filter((log) =>
            log.system === null ? out : platforms.includes(log.system)
        );
        if (first) {
            const log = rest.reduce(
                (best, next) =>
                    (next.hype ?? 0) > (best.hype ?? 0) ? next : best,
                first
            );
            return { ...candidate, hype: log.hype, backlogLogId: log.id };
        }
        const sources = out
            ? candidate.sources.filter((s) => s.kind === "list")
            : [];
        return sources.length > 0 ? { ...candidate, sources } : [];
    });
};
