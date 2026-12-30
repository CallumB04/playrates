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

/** Where a waiting reel stands, counted in covers: enough to its left for
 *  a wide screen. */
export const REEL_START = 5;
/** How many are drawn while it waits: as many again on its right. */
export const REEL_IDLE = REEL_START * 2 + 1;
/** The most games one reel goes round. A long backlog's spin would
 *  otherwise fetch fifty covers, most of them too quick to see. */
const REEL_GAMES = 14;
/** Covers that go by before the pick, at the least, and past it. */
const REEL_RUN = 38;
const REEL_AFTER = REEL_START + 1;

/** The games a reel goes round, shuffled, with `first` standing between
 *  the marks: the last pick, when it's spun again. */
export const reelOrder = <T extends Pickable>(
    pool: T[],
    random: () => number = Math.random,
    first?: T
): T[] => {
    const rest = pool.filter((c) => c.game.id !== first?.game.id);
    for (let i = rest.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [rest[i], rest[j]] = [rest[j]!, rest[i]!];
    }
    const order = rest.slice(0, REEL_GAMES - (first ? 1 : 0));
    if (first) order.splice(REEL_START % (order.length + 1), 0, first);
    return order;
};

/** The order gone round for as long as the strip is. */
export const goRound = <T>(order: T[], length: number): T[] =>
    order.length === 0
        ? []
        : Array.from({ length }, (_, i) => order[i % order.length]!);

/**
 * The strip a spin runs along, and which cover it stops on. It goes round
 * the same order the waiting reel showed, so nothing jumps as it starts
 * and no game comes by twice until the rest have. A pick the order left
 * out takes the place of one not on the screen yet.
 */
export const reelTo = <T extends Pickable>(
    order: T[],
    picked: T
): { reel: T[]; landAt: number } => {
    const round = [...order];
    let at = round.findIndex((c) => c.game.id === picked.game.id);
    if (at === -1) {
        at = round.length > REEL_IDLE ? REEL_IDLE : round.length;
        round[at] = picked;
    }
    const from = REEL_START + REEL_RUN;
    const landAt =
        from + ((((at - from) % round.length) + round.length) % round.length);
    return { reel: goRound(round, landAt + REEL_AFTER + 1), landAt };
};
