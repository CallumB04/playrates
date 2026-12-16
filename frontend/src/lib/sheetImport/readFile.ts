import { parseSheet, type Sheet } from "./parse";

export type FileProblem = "unsupported" | "unreadable";

export type ReadFile = { sheet: Sheet } | { problem: FileProblem };

const extensionOf = (name: string) =>
    name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";

/** What the file picker offers. */
export const SHEET_ACCEPT =
    ".csv,.tsv,.txt,.xlsx,.xlsm,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * A picked file as a sheet: CSV and its cousins as text, an Excel
 * workbook's first sheet. The older formats (.xls, Numbers, OpenDocument)
 * are refused by name rather than read as gibberish.
 */
export const readSheetFile = async (file: File): Promise<ReadFile> => {
    const extension = extensionOf(file.name);
    if (["csv", "tsv", "txt"].includes(extension)) {
        return { sheet: parseSheet(await file.text()) };
    }
    if (!["xlsx", "xlsm"].includes(extension)) {
        return { problem: "unsupported" };
    }
    try {
        // Only for a workbook: most sheets arrive as CSV.
        const { parseXlsx } = await import("./xlsx");
        return {
            sheet: parseXlsx(new Uint8Array(await file.arrayBuffer())),
        };
    } catch {
        return { problem: "unreadable" };
    }
};
