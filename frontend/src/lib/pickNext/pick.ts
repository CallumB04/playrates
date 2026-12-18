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

/**
 * The strip a reel spins along: `before` covers, the pick, then `after`
 * more for it to show past the marker as it stops. Covers come from the
 * rest of the pool at random, never the same one twice running.
 */
export const reelOf = <T extends Pickable>(
    pool: T[],
    picked: T,
    before: number,
    after: number,
    random: () => number = Math.random
): T[] => {
    const others = pool.filter((c) => c.game.id !== picked.game.id);
    if (others.length === 0) return [picked];
    const run = (length: number, last?: T) => {
        const out: T[] = [];
        while (out.length < length) {
            const next = others[Math.floor(random() * others.length)]!;
            // A cover twice in a row looks as if the reel has stuck.
            if (others.length > 1 && (out.at(-1) ?? last) === next) continue;
            out.push(next);
        }
        return out;
    };
    const lead = run(before);
    return [...lead, picked, ...run(after, picked)];
};
