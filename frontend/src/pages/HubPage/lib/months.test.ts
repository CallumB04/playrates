import { describe, expect, it } from "vitest";
import type { Game } from "@playrates/shared";
import { byMonth } from "./months";

const game = (
    id: number,
    releaseDate: string | null,
    releasePrecision: Game["releasePrecision"] = "day"
) => ({ id, releaseDate, releasePrecision }) as Game;

describe("byMonth", () => {
    it("files games under the month they're out, soonest first", () => {
        const { months } = byMonth([
            game(1, "2026-12-31"),
            game(2, "2027-01-14"),
            game(3, "2027-01-31", "month"),
        ]);
        expect(
            months.map((m) => [m.name, m.year, m.games.map((g) => g.id)])
        ).toEqual([
            ["December", "2026", [1]],
            ["January", "2027", [2, 3]],
        ]);
    });

    it("keeps apart a game known only to its quarter or year, or not at all", () => {
        const { months, undated } = byMonth([
            game(1, "2027-03-31", "quarter"),
            game(2, "2027-12-31", "year"),
            game(3, null),
        ]);
        expect(months).toEqual([]);
        expect(undated.map((g) => g.id)).toEqual([1, 2, 3]);
    });

    it("shows a game once when two pages both had it", () => {
        const { months } = byMonth([
            game(1, "2027-01-14"),
            game(1, "2027-01-14"),
        ]);
        expect(months[0]!.games).toHaveLength(1);
    });
});
