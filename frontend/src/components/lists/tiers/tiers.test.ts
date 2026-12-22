import { describe, expect, it } from "vitest";
import type { GameListEntry, Tier } from "@playrates/shared";
import { buildGame } from "../../../test/msw/handlers";
import {
    findSlot,
    groupByTier,
    moveGame,
    removeFromGroups,
    sameGroups,
    slotName,
    stepGame,
    toPlacements,
} from "./tiers";

const entry = (id: number, tier: Tier | null): GameListEntry => ({
    game: buildGame({ id }),
    rank: id,
    addedAt: "2026-12-01T00:00:00Z",
    tier,
});

const groups = groupByTier([
    entry(1, "s"),
    entry(2, "s"),
    entry(3, "b"),
    entry(4, null),
]);

describe("tier groups", () => {
    it("sorts games into their tiers, with the unplaced in a tray", () => {
        expect(groups.s).toEqual([1, 2]);
        expect(groups.b).toEqual([3]);
        expect(groups.unplaced).toEqual([4]);
        expect(groups.f).toEqual([]);
    });

    it("hands the API every game, best tier first, unplaced last", () => {
        expect(toPlacements(groups)).toEqual([
            { gameId: 1, tier: "s" },
            { gameId: 2, tier: "s" },
            { gameId: 3, tier: "b" },
            { gameId: 4, tier: null },
        ]);
    });

    it("moves a game to the end of another tier", () => {
        const next = moveGame(groups, 4, "s");
        expect(next.s).toEqual([1, 2, 4]);
        expect(next.unplaced).toEqual([]);
    });

    it("moves a game to a place within a tier", () => {
        expect(moveGame(groups, 3, "s", 0).s).toEqual([3, 1, 2]);
        expect(moveGame(groups, 2, "s", 0).s).toEqual([2, 1]);
    });

    it("keeps an index past either end inside the tier", () => {
        expect(moveGame(groups, 3, "s", 99).s).toEqual([1, 2, 3]);
        expect(moveGame(groups, 3, "s", -4).s).toEqual([3, 1, 2]);
    });

    it("leaves the groups alone for a game that isn’t in them", () => {
        expect(moveGame(groups, 99, "a")).toBe(groups);
    });

    it("finds a game’s slot and takes it out", () => {
        expect(findSlot(groups, 3)).toBe("b");
        expect(findSlot(groups, 99)).toBeUndefined();
        expect(findSlot(removeFromGroups(groups, 3), 3)).toBeUndefined();
    });

    it("says whether two arrangements are the same", () => {
        expect(sameGroups(groups, { ...groups })).toBe(true);
        expect(sameGroups(groups, moveGame(groups, 2, "s", 0))).toBe(false);
    });

    it("names a tier as it’s said aloud", () => {
        expect(slotName("s")).toBe("S tier");
        expect(slotName("unplaced")).toBe("Unplaced");
    });
});

describe("a keyboard step", () => {
    it("goes up a tier, keeping its place along", () => {
        const next = stepGame(groups, 3, "up");
        expect(next.a).toEqual([3]);
        expect(next.b).toEqual([]);
    });

    it("stops at an empty tier rather than skipping it", () => {
        expect(stepGame(groups, 3, "down").c).toEqual([3]);
    });

    it("goes down from F into the tray, and no further", () => {
        const inF = moveGame(groups, 3, "f");
        expect(stepGame(inF, 3, "down").unplaced).toEqual([3, 4]);
        expect(stepGame(groups, 4, "down")).toBe(groups);
        expect(stepGame(groups, 1, "up")).toBe(groups);
    });

    it("moves along its own tier, and not past either end", () => {
        expect(stepGame(groups, 1, "right").s).toEqual([2, 1]);
        expect(stepGame(groups, 1, "left")).toBe(groups);
        expect(stepGame(groups, 2, "right")).toBe(groups);
    });
});
