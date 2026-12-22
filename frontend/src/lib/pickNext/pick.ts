/** What a pick needs to know of a game. */
export interface Pickable {
    game: { id: number };
    hype: number | null;
}

/**
 * A game's chance of being picked: each flame doubles it, so a five is
 * sixteen times a one. A game with no hype set sits in the middle, as a
 * three, rather than at the bottom: nobody said they weren't keen.
 */
export const pickWeight = (hype: number | null): number =>
    2 ** ((hype ?? 3) - 1);

/**
 * One game, weighted by hype. Never the one just picked while there's
 * another to give, so spinning again always shows something new.
 */
export const pickGame = <T extends Pickable>(
    pool: T[],
    random: () => number = Math.random,
    notGameId?: number
): T | null => {
    const from =
        pool.length > 1 ? pool.filter((c) => c.game.id !== notGameId) : pool;
    const total = from.reduce((sum, c) => sum + pickWeight(c.hype), 0);
    let left = random() * total;
    for (const candidate of from) {
        left -= pickWeight(candidate.hype);
        if (left < 0) return candidate;
    }
    return from.at(-1) ?? null;
};

/** How many covers show on the reel at once, about: none of them twice. */
export const REEL_WINDOW = 5;

/**
 * The strip a reel spins along: `before` covers, the pick, then `after`
 * more for it to show past the marker as it stops. Covers come from the
 * rest of the pool at random, none again within a screen's width of
 * itself while the pool has enough to go round; `history` is what the
 * strip carries on from, so where it joins doesn't repeat either.
 */
export const reelOf = <T extends Pickable>(
    pool: T[],
    picked: T,
    before: number,
    after: number,
    random: () => number = Math.random,
    history: T[] = []
): T[] => {
    const others = pool.filter((c) => c.game.id !== picked.game.id);
    if (others.length === 0) return [picked];
    // Kept apart by as many as the pool allows, up to a screen.
    const gap = Math.min(REEL_WINDOW - 1, others.length - 1);
    const out: T[] = [...history];
    const run = (length: number) => {
        const start = out.length;
        while (out.length - start < length) {
            const recent = new Set(
                out.slice(Math.max(0, out.length - gap)).map((c) => c.game.id)
            );
            const free = others.filter((c) => !recent.has(c.game.id));
            const from = free.length > 0 ? free : others;
            out.push(from[Math.floor(random() * from.length)]!);
        }
    };
    run(before);
    out.push(picked);
    run(after);
    return out.slice(history.length);
};
