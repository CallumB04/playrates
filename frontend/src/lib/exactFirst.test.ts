import { describe, expect, it } from "vitest";
import { exactFirst } from "./exactFirst";

const games = (...titles: string[]) => titles.map((title) => ({ title }));

describe("exactFirst", () => {
    it("puts the game whose title is what was typed first", () => {
        expect(
            exactFirst(games("Hades II", "Hades", "Hadestown"), "hades").map(
                (g) => g.title
            )
        ).toEqual(["Hades", "Hades II", "Hadestown"]);
    });

    it("ignores case, accents and punctuation in the match", () => {
        expect(
            exactFirst(games("Pokémon Red", "Pokemon: Red"), "pokemon red").map(
                (g) => g.title
            )
        ).toEqual(["Pokémon Red", "Pokemon: Red"]);
        expect(
            exactFirst(games("Doom Eternal", "DOOM"), " doom ")[0]!.title
        ).toBe("DOOM");
    });

    it("keeps the order as it was without an exact match or a term", () => {
        const order = games("Zelda", "Zelda II");
        expect(exactFirst(order, "link")).toEqual(order);
        expect(exactFirst(order, "  ")).toEqual(order);
    });
});
