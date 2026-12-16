import { describe, expect, it } from "vitest";
import { delimiterOf, parseSheet } from "./parse";

describe("parseSheet", () => {
    it("reads a CSV with quoted commas, quotes and line breaks", () => {
        const sheet = parseSheet(
            'Title,Notes\r\n"Hades, the game","said ""wow""\nthen more"\r\nCeleste,\n'
        );
        expect(sheet).toEqual({
            headers: ["Title", "Notes"],
            rows: [
                ["Hades, the game", 'said "wow"\nthen more'],
                ["Celeste", ""],
            ],
        });
    });

    it("reads rows pasted from a spreadsheet, tab apart", () => {
        expect(parseSheet("Game\tRating\nHades\t9").rows).toEqual([
            ["Hades", "9"],
        ]);
    });

    it("drops blank rows and a byte-order mark, pads short rows and names blank headers", () => {
        expect(parseSheet("\uFEFFName,\n\n,\nHades\n")).toEqual({
            headers: ["Name", "Column 2"],
            rows: [["Hades", ""]],
        });
    });

    it("has nothing for an empty file", () => {
        expect(parseSheet("")).toEqual({ headers: [], rows: [] });
    });
});

describe("delimiterOf", () => {
    it("takes the delimiter the first line uses most, outside quotes", () => {
        expect(delimiterOf("a;b;c\n1,2")).toBe(";");
        expect(delimiterOf('"a,b";c')).toBe(";");
        expect(delimiterOf("just one")).toBe(",");
    });
});
