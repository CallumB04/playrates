/** A sheet as read: its first row's names, and the rows under them. */
export interface Sheet {
    headers: string[];
    rows: string[][];
}

const DELIMITERS = ["\t", ",", ";"] as const;

/** The delimiter the first line uses most, outside quotes: a tab from a
 *  spreadsheet's copy, a semicolon from a European Excel, a comma else. */
export const delimiterOf = (text: string): string => {
    const counts = new Map<string, number>(DELIMITERS.map((d) => [d, 0]));
    let quoted = false;
    for (const ch of text) {
        if (ch === '"') quoted = !quoted;
        else if (!quoted && (ch === "\n" || ch === "\r")) break;
        else if (!quoted && counts.has(ch)) counts.set(ch, counts.get(ch)! + 1);
    }
    const [best] = [...counts].sort((a, b) => b[1] - a[1]);
    return best && best[1] > 0 ? best[0] : ",";
};

/**
 * Reads CSV or TSV as spreadsheets write it: quoted fields may hold the
 * delimiter, line breaks and doubled quotes. Blank rows are dropped, and
 * every row is padded to the header's width.
 */
export const parseSheet = (input: string): Sheet => {
    const text = input.replace(/^\uFEFF/, "");
    const delimiter = delimiterOf(text);
    const table: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i]!;
        if (quoted) {
            if (ch === '"' && text[i + 1] === '"') {
                field += '"';
                i += 1;
            } else if (ch === '"') quoted = false;
            else field += ch;
        } else if (ch === '"' && field === "") quoted = true;
        else if (ch === delimiter) {
            row.push(field);
            field = "";
        } else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") i += 1;
            row.push(field);
            table.push(row);
            row = [];
            field = "";
        } else field += ch;
    }
    row.push(field);
    table.push(row);
    return toSheet(table);
};

/** Rows as read into a sheet: blank rows dropped, cells trimmed, the first
 *  row as the names and every row padded to its width. */
export const toSheet = (table: string[][]): Sheet => {
    const kept = table
        .map((r) => r.map((cell) => cell.trim()))
        .filter((r) => r.some((cell) => cell !== ""));
    const [headers = [], ...rows] = kept;
    return {
        headers: headers.map((h, i) => h || `Column ${i + 1}`),
        rows: rows.map((r) =>
            Array.from({ length: headers.length }, (_, i) => r[i] ?? "")
        ),
    };
};
