import { describe, expect, it } from "vitest";
import { pickGame, pickWeight, reelOf } from "./pick";

const game = (id: number, hype: number | null = null) => ({
    game: { id },
    hype,
});

/** A random() that hands back each of these in turn. */
const sequence = (...values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length]!;
};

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

describe("reelOf", () => {
    it("runs through the others without repeating a cover, lands on the pick and runs on past it", () => {
        const pool = [game(1), game(2), game(3)];
        const reel = reelOf(
            pool,
            pool[0]!,
            4,
            2,
            sequence(0, 0, 0.6, 0.6, 0, 0.6, 0)
        );
        expect(reel.map((c) => c.game.id)).toEqual([2, 3, 2, 3, 1, 2, 3]);
    });

    it("is just the pick when there's nothing else", () => {
        const only = game(1);
        expect(reelOf([only], only, 10, 3)).toEqual([only]);
    });
});
