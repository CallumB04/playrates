import { describe, expect, it } from "vitest";
import {
    goRound,
    pickGame,
    pickWeight,
    REEL_IDLE,
    REEL_START,
    reelOrder,
    reelTo,
} from "./pick";

const game = (id: number, hype: number | null = null) => ({
    game: { id },
    hype,
});

describe("pickWeight", () => {
    it("doubles with each flame, and puts no hype in the middle", () => {
        expect([1, 2, 3, 4, 5].map(pickWeight)).toEqual([1, 2, 4, 8, 16]);
        expect(pickWeight(null)).toBe(pickWeight(3));
    });
});

describe("pickGame", () => {
    it("picks in proportion to the weights", () => {
        // Weights 1 and 16: the first takes the bottom seventeenth.
        const pool = [game(1, 1), game(2, 5)];
        expect(pickGame(pool, () => 0.05)?.game.id).toBe(1);
        expect(pickGame(pool, () => 0.06)?.game.id).toBe(2);
        expect(pickGame(pool, () => 0.9999)?.game.id).toBe(2);
    });

    it("favours the most hyped game over many spins", () => {
        const pool = [game(1, 1), game(2, 3), game(3, 5)];
        const counts = new Map<number, number>();
        for (let i = 0; i < 2100; i++) {
            const id = pickGame(pool, () => i / 2100)!.game.id;
            counts.set(id, (counts.get(id) ?? 0) + 1);
        }
        // 1 : 4 : 16 of 21.
        expect(counts.get(1)).toBe(100);
        expect(counts.get(2)).toBe(400);
        expect(counts.get(3)).toBe(1600);
    });

    it("never repeats the last pick while there's another", () => {
        const pool = [game(1, 5), game(2, 1)];
        expect(pickGame(pool, () => 0, 1)?.game.id).toBe(2);
        expect(pickGame([game(1)], () => 0, 1)?.game.id).toBe(1);
    });

    it("has nothing to pick from an empty pool", () => {
        expect(pickGame([], () => 0.5)).toBeNull();
    });
});

const pool = (n: number) => Array.from({ length: n }, (_, i) => game(i + 1));
const ids = (strip: { game: { id: number } }[]) => strip.map((c) => c.game.id);

describe("reelOrder", () => {
    it("goes round every game of a short backlog once, and a few of a long one", () => {
        expect(ids(reelOrder(pool(6))).sort()).toEqual([1, 2, 3, 4, 5, 6]);
        expect(new Set(ids(reelOrder(pool(42)))).size).toBe(14);
    });

    it("stands the last pick between the marks, to spin again from", () => {
        for (const n of [2, 3, 9, 42]) {
            const games = pool(n);
            const order = reelOrder(games, Math.random, games[1]);
            expect(goRound(order, REEL_IDLE)[REEL_START]?.game.id).toBe(2);
            expect(new Set(ids(order)).size).toBe(order.length);
        }
    });
});

describe("reelTo", () => {
    it("sets off from the covers it was standing on, and stops on the pick", () => {
        for (const n of [2, 3, 12, 14, 42]) {
            const games = pool(n);
            const order = reelOrder(games);
            for (const picked of games) {
                const { reel, landAt } = reelTo(order, picked);
                expect(reel[landAt]?.game.id).toBe(picked.game.id);
                expect(ids(reel.slice(0, REEL_IDLE))).toEqual(
                    ids(goRound(order, REEL_IDLE))
                );
                // Covers to its right, for the strip to show past it.
                expect(reel.length).toBeGreaterThan(landAt + REEL_START);
            }
        }
    });

    /* 42 games in a backlog and Overwatch twice on the screen at once. */
    it("shows no cover twice within a screen of itself", () => {
        const games = pool(42);
        const { reel } = reelTo(reelOrder(games), games[41]!);
        for (let i = 0; i + REEL_IDLE <= reel.length; i++) {
            const shown = ids(reel.slice(i, i + REEL_IDLE));
            expect(new Set(shown).size).toBe(REEL_IDLE);
        }
    });
});
