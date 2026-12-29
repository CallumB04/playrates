import { describe, expect, it } from "vitest";
import { shortTitle } from "./shortTitle";

describe("shortTitle", () => {
    it("leaves a title that fits alone", () => {
        expect(shortTitle("The Witcher 3: Wild Hunt")).toBe(
            "The Witcher 3: Wild Hunt"
        );
    });

    it("cuts a long one after a whole word, with nothing hanging off it", () => {
        expect(
            shortTitle("Star Wars: Knights of the Old Republic II - The Sith")
        ).toBe("Star Wars: Knights of the Old Republic II…");
    });

    it("cuts even a single endless word", () => {
        expect(shortTitle("a".repeat(60))).toBe(`${"a".repeat(42)}…`);
    });
});
