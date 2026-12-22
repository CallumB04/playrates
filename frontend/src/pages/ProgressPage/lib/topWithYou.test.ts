import { describe, expect, it } from "vitest";
import type { LeaderboardRow } from "@playrates/shared";
import { topWithYou } from "./topWithYou";

const rows = (you: number): LeaderboardRow[] =>
    Array.from(
        { length: 8 },
        (_, i) => ({ rank: i + 1, isYou: i + 1 === you }) as LeaderboardRow
    );
const ranks = (you: number) => topWithYou(rows(you)).map((r) => r.rank);

describe("topWithYou", () => {
    it("adds you after the first five when you're further down", () => {
        expect(ranks(7)).toEqual([1, 2, 3, 4, 5, 7]);
    });

    it("lists you once when you're in the first five", () => {
        expect(ranks(2)).toEqual([1, 2, 3, 4, 5]);
    });
});
