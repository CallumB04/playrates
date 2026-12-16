import { strFromU8, unzipSync } from "fflate";
import { toSheet, type Sheet } from "./parse";

/** Excel's built-in number formats that show a date. */
const DATE_FORMATS = new Set([
    14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36,
    45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58,
]);

const DAY = 86_400_000;

const xml = (text: string) =>
    new DOMParser().parseFromString(text, "application/xml");

/** By local name, whatever prefix the file's writer gave the namespace. */
const all = (node: Document | Element, name: string) => [
    ...node.getElementsByTagNameNS("*", name),
];

/** A custom format is a date if it has days or years once the quoted text
 *  and [colour] parts are gone: "mm" alone is minutes as often as months. */
const isDateCode = (code: string) =>
    /[dy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""));

/** Which of the file's cell styles show a date, by their index. */
const dateStyles = (styles: Document | null): boolean[] => {
    if (!styles) return [];
    const custom = new Map(
        all(styles, "numFmt").map((f) => [
            Number(f.getAttribute("numFmtId")),
            f.getAttribute("formatCode") ?? "",
        ])
    );
    const [cellXfs] = all(styles, "cellXfs");
    if (!cellXfs) return [];
    return all(cellXfs, "xf").map((xf) => {
        const id = Number(xf.getAttribute("numFmtId") ?? 0);
        const code = custom.get(id);
        return code === undefined ? DATE_FORMATS.has(id) : isDateCode(code);
    });
};

/** A date cell's serial number as YYYY-MM-DD. */
const serialDate = (serial: number, from1904: boolean) =>
    new Date(
        (from1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)) +
            Math.floor(serial) * DAY
    )
        .toISOString()
        .slice(0, 10);

/** "C12" to 2. */
const columnOf = (ref: string): number => {
    const letters = ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? "";
    let n = 0;
    for (const ch of letters) n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
};

/** A string's text, without the pronunciation guides some carry. */
const textOf = (node: Element) =>
    all(node, "t")
        .filter((t) => t.parentElement?.localName !== "rPh")
        .map((t) => t.textContent ?? "")
        .join("");

/** A number as a person typed it, not as floating point stored it. */
const plainNumber = (raw: string) => {
    const n = Number(raw);
    return Number.isFinite(n) ? String(Number(n.toPrecision(12))) : raw;
};

/** The sheet's path in the zip from the workbook's first sheet. */
const firstSheetPath = (
    files: Record<string, Uint8Array>,
    workbook: Document
): string | undefined => {
    const [sheet] = all(workbook, "sheet");
    const id =
        sheet?.getAttributeNS(
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
            "id"
        ) ?? sheet?.getAttribute("r:id");
    const rels = files["xl/_rels/workbook.xml.rels"];
    const target =
        id && rels
            ? all(xml(strFromU8(rels)), "Relationship")
                  .find((r) => r.getAttribute("Id") === id)
                  ?.getAttribute("Target")
            : null;
    if (target) {
        return target.startsWith("/") ? target.slice(1) : `xl/${target}`;
    }
    return Object.keys(files)
        .filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f))
        .sort()[0];
};

/**
 * Reads the first sheet of an Excel workbook (.xlsx) into rows, the way
 * the sheet shows them: shared and inline text, numbers without floating
 * point's tails, and date cells as dates. Throws if it isn't one.
 */
export const parseXlsx = (data: Uint8Array): Sheet => {
    const files = unzipSync(data, {
        filter: (file) => file.name.startsWith("xl/"),
    });
    const read = (path: string) => {
        const file = files[path];
        return file ? xml(strFromU8(file)) : null;
    };
    const workbook = read("xl/workbook.xml");
    if (!workbook) throw new Error("No workbook in the file");
    const path = firstSheetPath(files, workbook);
    const sheet = path ? read(path) : null;
    if (!sheet) throw new Error("No sheet in the workbook");

    const strings = all(read("xl/sharedStrings.xml") ?? sheet, "si").map(
        textOf
    );
    const dates = dateStyles(read("xl/styles.xml"));
    const from1904 = all(workbook, "workbookPr").some((p) =>
        ["1", "true"].includes(p.getAttribute("date1904") ?? "")
    );

    const table = all(sheet, "row").map((row) => {
        const cells: string[] = [];
        all(row, "c").forEach((cell) => {
            const ref = cell.getAttribute("r");
            const at = ref ? columnOf(ref) : cells.length;
            const type = cell.getAttribute("t");
            const value = all(cell, "v")[0]?.textContent ?? "";
            let text: string;
            if (type === "s") text = strings[Number(value)] ?? "";
            else if (type === "inlineStr") text = textOf(cell);
            else if (type === "b") text = value === "1" ? "TRUE" : "FALSE";
            else if (type === "e") text = "";
            else if (type === "str" || type === "d") text = value;
            else if (value === "") text = "";
            else if (dates[Number(cell.getAttribute("s") ?? 0)])
                text = serialDate(Number(value), from1904);
            else text = plainNumber(value);
            while (cells.length < at) cells.push("");
            cells[at] = text;
        });
        return cells;
    });
    return toSheet(table);
};
