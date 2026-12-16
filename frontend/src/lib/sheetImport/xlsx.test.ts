import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { parseXlsx } from "./xlsx";

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const R =
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

const workbook = (sheets = '<sheet name="Games" sheetId="1" r:id="rId1"/>') =>
    `<workbook ${NS} ${R}><sheets>${sheets}</sheets></workbook>`;

const rels = (target = "worksheets/sheet1.xml") =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="${target}"/></Relationships>`;

const zip = (files: Record<string, string>) =>
    zipSync(
        Object.fromEntries(
            Object.entries(files).map(([name, text]) => [name, strToU8(text)])
        )
    );

const book = (rows: string, extra: Record<string, string> = {}) =>
    zip({
        "xl/workbook.xml": workbook(),
        "xl/_rels/workbook.xml.rels": rels(),
        "xl/worksheets/sheet1.xml": `<worksheet ${NS}><sheetData>${rows}</sheetData></worksheet>`,
        ...extra,
    });

describe("parseXlsx", () => {
    it("reads shared, inline and formula text, numbers and true or false", () => {
        const sheet = parseXlsx(
            book(
                '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Done</t></is></c></row>' +
                    '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>8.6999999999999993</v></c><c r="C2" t="b"><v>1</v></c></row>' +
                    '<row r="3"><c r="A3" t="str"><f>A1</f><v>Celeste</v></c><c r="C3" t="e"><v>#N/A</v></c></row>',
                {
                    "xl/sharedStrings.xml": `<sst ${NS}><si><t>Game</t></si><si><t>Score</t></si><si><r><t>Ha</t></r><r><t>des</t></r><rPh><t>x</t></rPh></si></sst>`,
                }
            )
        );
        expect(sheet).toEqual({
            headers: ["Game", "Score", "Done"],
            rows: [
                ["Hades", "8.7", "TRUE"],
                ["Celeste", "", ""],
            ],
        });
    });

    it("puts a cell under its own column when the ones before it are empty", () => {
        const sheet = parseXlsx(
            book(
                '<row><c t="inlineStr"><is><t>A</t></is></c><c t="inlineStr"><is><t>B</t></is></c><c t="inlineStr"><is><t>C</t></is></c></row>' +
                    '<row><c r="C2" t="inlineStr"><is><t>only C</t></is></c></row>'
            )
        );
        expect(sheet.rows).toEqual([["", "", "only C"]]);
    });

    it("turns date cells into dates, by built-in or custom format", () => {
        const styles = `<styleSheet ${NS}><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.0&quot;h&quot;"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>`;
        const sheet = parseXlsx(
            book(
                '<row><c t="inlineStr"><is><t>Started</t></is></c><c t="inlineStr"><is><t>Finished</t></is></c><c t="inlineStr"><is><t>Hours</t></is></c><c t="inlineStr"><is><t>Plain</t></is></c></row>' +
                    '<row><c s="1"><v>45352</v></c><c s="2"><v>45353.5</v></c><c s="3"><v>12</v></c><c s="0"><v>45352</v></c></row>',
                { "xl/styles.xml": styles }
            )
        );
        expect(sheet.rows).toEqual([
            ["2024-03-01", "2024-03-02", "12", "45352"],
        ]);
    });

    it("counts from 1904 when the workbook says so", () => {
        const files = {
            "xl/workbook.xml": `<workbook ${NS} ${R}><workbookPr date1904="1"/><sheets><sheet r:id="rId1"/></sheets></workbook>`,
            "xl/_rels/workbook.xml.rels": rels("/xl/worksheets/sheet1.xml"),
            "xl/worksheets/sheet1.xml": `<worksheet ${NS}><sheetData><row><c t="inlineStr"><is><t>Date</t></is></c></row><row><c s="1"><v>0</v></c></row></sheetData></worksheet>`,
            "xl/styles.xml": `<styleSheet ${NS}><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`,
        };
        expect(parseXlsx(zip(files)).rows).toEqual([["1904-01-01"]]);
    });

    it("finds the first sheet without relationships, and refuses a file that isn't a workbook", () => {
        const files = {
            "xl/workbook.xml": workbook('<sheet name="x"/>'),
            "xl/worksheets/sheet2.xml": `<worksheet ${NS}><sheetData><row><c t="inlineStr"><is><t>Two</t></is></c></row></sheetData></worksheet>`,
            "xl/worksheets/sheet1.xml": `<worksheet ${NS}><sheetData><row><c t="inlineStr"><is><t>One</t></is></c></row></sheetData></worksheet>`,
        };
        expect(parseXlsx(zip(files)).headers).toEqual(["One"]);
        expect(() => parseXlsx(zip({ "word/document.xml": "<w/>" }))).toThrow();
        expect(() =>
            parseXlsx(zip({ "xl/workbook.xml": workbook() }))
        ).toThrow();
        expect(() => parseXlsx(strToU8("Name,Status"))).toThrow();
    });
});
