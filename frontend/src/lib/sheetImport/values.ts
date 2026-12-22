/** What a sheet's ratings are out of: most often 5, 10 or 100, but any
 *  top score will do. */
export type RatingScale = number;

/** The scales most sheets use, offered first. */
export const COMMON_SCALES = [5, 10, 100] as const;

const number = (raw: string): number | null => {
    const m = raw.replace(",", ".").match(/-?\d+(\.\d+)?/);
    return m ? Number(m[0]) : null;
};

/** The scale a column's ratings are out of, from the highest of them. */
export const scaleOf = (values: string[]): (typeof COMMON_SCALES)[number] => {
    const top = Math.max(
        0,
        ...values.flatMap((v) => {
            const n = number(v);
            return n === null ? [] : [n];
        })
    );
    return top <= 5 ? 5 : top <= 10 ? 10 : 100;
};

/** A spread of a column's ratings, highest first, to show what each
 *  becomes: the top, the bottom and a couple between. */
export const ratingExamples = (values: string[], count = 4): string[] => {
    const all = [...new Set(values.map((v) => v.trim()))]
        .filter(Boolean)
        .sort(
            (a, b) =>
                (number(b) ?? -Infinity) - (number(a) ?? -Infinity) ||
                a.localeCompare(b)
        );
    if (all.length <= count) return all;
    const picks = new Set(
        Array.from({ length: count }, (_, i) =>
            Math.round((i * (all.length - 1)) / (count - 1))
        )
    );
    return all.filter((_, i) => picks.has(i));
};

/** A rating out of 10 in half points, or null for none. "4/5" keeps its
 *  own scale; stars count as points out of 5. */
export const toRating = (raw: string, scale: RatingScale): number | null => {
    const stars = [...raw].filter((c) => c === "★").length;
    const out = raw.match(/^\s*([\d.,]+)\s*\/\s*(\d+)\s*$/);
    const [value, of] = stars
        ? [stars + (raw.includes("½") ? 0.5 : 0), 5]
        : out
          ? [number(out[1]!), Number(out[2])]
          : [number(raw), scale];
    if (value === null || !(value > 0) || !(of > 0)) return null;
    const rating = Math.round((value / of) * 20) / 2;
    return Math.min(10, Math.max(0.5, rating));
};

/** Hours as sheets write them: "12", "12.5", "12h 30m", "12:30", "45m". */
export const toHours = (raw: string): number | null => {
    const text = raw.trim().toLowerCase();
    if (!text) return null;
    const clock = text.match(/^(\d+):(\d{1,2})$/);
    if (clock) return round(Number(clock[1]) + Number(clock[2]) / 60);
    const h = text.match(/([\d.,]+)\s*h/);
    const m = text.match(/([\d.,]+)\s*m/);
    if (h || m) {
        return round(
            (h ? (number(h[1]!) ?? 0) : 0) + (m ? (number(m[1]!) ?? 0) / 60 : 0)
        );
    }
    const n = number(text);
    return n !== null && n >= 0 ? round(n) : null;
};

const round = (n: number) => Math.min(99_999, Math.round(n * 10) / 10);

/** Which way round a column's dates go, when they're written with numbers
 *  alone: a day past 12 settles it, and British it is otherwise. */
export type DateOrder = "dmy" | "mdy";

const NUMERIC = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/;

export const dateOrderOf = (values: string[]): DateOrder => {
    for (const v of values) {
        const m = v.trim().match(NUMERIC);
        if (!m) continue;
        if (Number(m[1]) > 12) return "dmy";
        if (Number(m[2]) > 12) return "mdy";
    }
    return "dmy";
};

const MONTHS = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
];

const iso = (y: number, m: number, d: number): string | null => {
    const at = new Date(Date.UTC(y, m - 1, d));
    if (
        at.getUTCFullYear() !== y ||
        at.getUTCMonth() !== m - 1 ||
        at.getUTCDate() !== d
    )
        return null;
    return at.toISOString().slice(0, 10);
};

const fullYear = (y: string) =>
    y.length === 2 ? (Number(y) > 50 ? 1900 : 2000) + Number(y) : Number(y);

/** A date as YYYY-MM-DD, or null if it isn't one: "2024-03-01",
 *  "01/03/2024", "1 March 2024", "March 1, 2024". */
export const toDate = (raw: string, order: DateOrder): string | null => {
    const text = raw.trim().toLowerCase();
    const isoish = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (isoish)
        return iso(Number(isoish[1]), Number(isoish[2]), Number(isoish[3]));
    const numeric = text.match(NUMERIC);
    if (numeric) {
        const [a, b] = [Number(numeric[1]), Number(numeric[2])];
        const y = fullYear(numeric[3]!);
        return order === "dmy" ? iso(y, b, a) : iso(y, a, b);
    }
    const month = MONTHS.findIndex((m) => text.includes(m)) + 1;
    const year = text.match(/\b(\d{4})\b/);
    const day = text
        .replace(/\b\d{4}\b/, "")
        .match(/\b(\d{1,2})(st|nd|rd|th)?\b/);
    if (month > 0 && year && day)
        return iso(Number(year[1]), month, Number(day[1]));
    return null;
};
