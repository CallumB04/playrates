import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { readSheetFile } from "./readFile";

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

const workbook = () =>
    zipSync({
        "xl/workbook.xml": strToU8(`<workbook ${NS}><sheets/></workbook>`),
        "xl/worksheets/sheet1.xml": strToU8(
            `<worksheet ${NS}><sheetData><row><c t="inlineStr"><is><t>Game</t></is></c></row><row><c t="inlineStr"><is><t>Hades</t></is></c></row></sheetData></worksheet>`
        ),
    });

describe("readSheetFile", () => {
    it("reads a CSV as text", async () => {
        const file = new File(["Game,Status\nHades,Finished"], "Games.CSV");
        expect(await readSheetFile(file)).toEqual({
            sheet: {
                headers: ["Game", "Status"],
                rows: [["Hades", "Finished"]],
            },
        });
    });

    it("reads an Excel workbook's first sheet", async () => {
        const file = new File([workbook()], "games.xlsx");
        expect(await readSheetFile(file)).toEqual({
            sheet: { headers: ["Game"], rows: [["Hades"]] },
        });
    });

    it("says a broken workbook can't be read", async () => {
        const file = new File(["not a zip"], "games.xlsx");
        expect(await readSheetFile(file)).toEqual({ problem: "unreadable" });
    });

    it("refuses the older formats by name", async () => {
        for (const name of [
            "games.xls",
            "games.numbers",
            "games.ods",
            "games",
        ]) {
            expect(await readSheetFile(new File(["x"], name))).toEqual({
                problem: "unsupported",
            });
        }
    });
});
