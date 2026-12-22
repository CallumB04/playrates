import { TIERS, type GameListEntry, type Tier } from "@playrates/shared";

/** A tier, or the tray of games not in one yet. */
export type TierSlot = Tier | "unplaced";

export const TIER_SLOTS: readonly TierSlot[] = [...TIERS, "unplaced"];

/** Each slot's game ids, best tier first. */
export type TierGroups = Record<TierSlot, number[]>;

export const slotOf = (tier: Tier | null): TierSlot => tier ?? "unplaced";

export const tierOf = (slot: TierSlot): Tier | null =>
    slot === "unplaced" ? null : slot;

/** "S tier", or "Unplaced", as a screen reader and the sheet say it. */
export const slotName = (slot: TierSlot): string =>
    slot === "unplaced" ? "Unplaced" : `${slot.toUpperCase()} tier`;

export const groupByTier = (entries: GameListEntry[]): TierGroups => {
    const groups = Object.fromEntries(
        TIER_SLOTS.map((slot) => [slot, [] as number[]])
    ) as TierGroups;
    for (const entry of entries) groups[slotOf(entry.tier)].push(entry.game.id);
    return groups;
};

/** What the API takes: every game, best tier first, in its slot's order. */
export const toPlacements = (groups: TierGroups) =>
    TIER_SLOTS.flatMap((slot) =>
        groups[slot].map((gameId) => ({ gameId, tier: tierOf(slot) }))
    );

export const findSlot = (
    groups: TierGroups,
    gameId: number
): TierSlot | undefined =>
    TIER_SLOTS.find((slot) => groups[slot].includes(gameId));

/**
 * The game moved to a slot, at an index there (the end when none is
 * given). Within its own slot, the index is where it ends up.
 */
export const moveGame = (
    groups: TierGroups,
    gameId: number,
    to: TierSlot,
    index?: number
): TierGroups => {
    const from = findSlot(groups, gameId);
    if (from === undefined) return groups;
    const next = {
        ...groups,
        [from]: groups[from].filter((id) => id !== gameId),
    };
    const target = [...next[to]];
    const at =
        index === undefined
            ? target.length
            : Math.max(0, Math.min(index, target.length));
    target.splice(at, 0, gameId);
    next[to] = target;
    return next;
};

export const removeFromGroups = (
    groups: TierGroups,
    gameId: number
): TierGroups =>
    Object.fromEntries(
        TIER_SLOTS.map((slot) => [
            slot,
            groups[slot].filter((id) => id !== gameId),
        ])
    ) as TierGroups;

export const sameGroups = (a: TierGroups, b: TierGroups): boolean =>
    TIER_SLOTS.every(
        (slot) =>
            a[slot].length === b[slot].length &&
            a[slot].every((id, i) => b[slot][i] === id)
    );

export type Step = "up" | "down" | "left" | "right";

/**
 * A keyboard step: up and down to the tier above or below, empty ones and
 * the tray included, keeping its place along as far as the row allows;
 * left and right along its own tier. A step off either end stays put.
 */
export const stepGame = (
    groups: TierGroups,
    gameId: number,
    step: Step
): TierGroups => {
    const slot = findSlot(groups, gameId);
    if (slot === undefined) return groups;
    const at = groups[slot].indexOf(gameId);
    if (step === "left" || step === "right") {
        const to = at + (step === "left" ? -1 : 1);
        if (to < 0 || to >= groups[slot].length) return groups;
        return moveGame(groups, gameId, slot, to);
    }
    const next =
        TIER_SLOTS[TIER_SLOTS.indexOf(slot) + (step === "up" ? -1 : 1)];
    if (next === undefined) return groups;
    return moveGame(groups, gameId, next, Math.min(at, groups[next].length));
};
