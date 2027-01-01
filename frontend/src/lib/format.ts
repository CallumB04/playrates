import type { GameTimeToBeat, ReleasePrecision } from "@playrates/shared";

/**
 * The zone timestamps render in, from the signed-in profile. Set once by
 * AuthContext rather than threaded through every call site; changing it
 * refetches the profile, which repaints everything that shows a date.
 */
let displayZone = "UTC";

export const setDisplayTimeZone = (zone: string): void => {
    displayZone = zone;
};

export const displayTimeZone = (): string => displayZone;

/* Where a zone cannot be worked out at all. A real place rather than UTC, so
   the offsets and the daylight-saving jumps are somebody's. */
const FALLBACK_ZONE = "Europe/London";

/** The zone the browser reports, for someone who has never chosen one. */
export const browserTimeZone = (): string => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && zone !== "UTC" ? zone : FALLBACK_ZONE;
};

/** "UTC" is the column default, which means nobody has chosen yet — so the
 *  browser's own zone stands in until they do. */
export const effectiveTimeZone = (stored: string | undefined): string =>
    stored && stored !== "UTC" ? stored : browserTimeZone();

/** Every zone the runtime knows. supportedValuesOf is ES2022 and the app
 *  compiles to ES2020, so it is reached through a narrow cast. */
export const timeZones = (): string[] => {
    const supported = (
        Intl as { supportedValuesOf?: (key: "timeZone") => string[] }
    ).supportedValuesOf;
    return supported ? supported("timeZone") : [browserTimeZone()];
};

/* A formatter per zone and shape. Building one is not cheap, and a list of
   reviews asks for the same two over and over. */
const cache = new Map<string, Intl.DateTimeFormat>();

const formatter = (
    options: Intl.DateTimeFormatOptions,
    zone: string
): Intl.DateTimeFormat => {
    const key = `${zone}|${JSON.stringify(options)}`;
    let found = cache.get(key);
    if (!found) {
        found = new Intl.DateTimeFormat("en-GB", {
            ...options,
            timeZone: zone,
        });
        cache.set(key, found);
    }
    return found;
};

/* A date-only column is the day you picked, so it is read back in UTC. Shifting
   it into a zone moves a finish date across midnight. */
const isDateOnly = (iso: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(iso);

const zoneFor = (iso: string): string =>
    isDateOnly(iso) ? "UTC" : displayZone;

/** Today as a date field's value, in the viewer's zone: in UTC it is
 *  already tomorrow for anyone east of it after their evening begins. */
export const todayIsoDate = (now: Date = new Date()): string => {
    const part = (type: string) =>
        formatter(
            { year: "numeric", month: "2-digit", day: "2-digit" },
            displayZone
        )
            .formatToParts(now)
            .find((p) => p.type === type)!.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
};

/** How long until something, to the minute: "5h 12m", "12m", "1m". A
 *  last few seconds round up, so it never says "0m" while still waiting. */
export const formatWait = (ms: number): string => {
    const minutes = Math.max(1, Math.ceil(ms / 60_000));
    const hours = Math.floor(minutes / 60);
    return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
};

/** "Q1 2027", from a date IGDB parks on the quarter's last day. */
const quarterOf = (isoDate: string) =>
    `Q${Math.ceil(Number(isoDate.slice(5, 7)) / 3)} ${isoDate.slice(0, 4)}`;

/** "12 Mar" — enough to place a new release without spelling the year.
 *  One known only to its month, quarter or year says that much, not the
 *  last day of it: "Mar 2027", "Q1 2027", "2027". */
export const formatReleaseShort = (
    isoDate: string | null | undefined,
    precision?: ReleasePrecision | null
): string => {
    if (!isoDate) return "TBA";
    if (precision === "year") return isoDate.slice(0, 4);
    if (precision === "quarter") return quarterOf(isoDate);
    return formatter(
        precision === "month"
            ? { month: "short", year: "numeric" }
            : { day: "numeric", month: "short" },
        zoneFor(isoDate)
    ).format(new Date(isoDate));
};

/** A release date in full, as much of it as is known: "6 Nov 2026",
 *  "Nov 2026", "Q1 2027" or "2027". */
export const formatRelease = (
    isoDate: string,
    precision?: ReleasePrecision | null
): string =>
    precision === "year"
        ? isoDate.slice(0, 4)
        : precision === "quarter"
          ? quarterOf(isoDate)
          : precision === "month"
            ? formatter(
                  { month: "long", year: "numeric" },
                  zoneFor(isoDate)
              ).format(new Date(isoDate))
            : formatDate(isoDate);

/** The year from an ISO date, or an en dash when there isn't one. */
export const releaseYear = (isoDate: string | null | undefined): string =>
    isoDate ? isoDate.slice(0, 4) : "–";

/** A rating with only the decimals it needs: "10", "9.5", and "9.25" for
 *  someone's mean across two logs. */
export const formatRating = (rating: number | null | undefined): string =>
    rating === null || rating === undefined
        ? "–"
        : String(Number(rating.toFixed(2)));

/** An average across people, which can land anywhere, so always two
 *  decimals: "8.30" rather than "8.3", the same width as its neighbours. */
export const formatAverageRating = (
    rating: number | null | undefined
): string =>
    rating === null || rating === undefined ? "–" : rating.toFixed(2);

/** "8.5/10", for plain-text spots that can't use RatingBadge. */
export const formatRatingOutOfTen = (
    rating: number | null | undefined
): string =>
    rating === null || rating === undefined
        ? "–"
        : `${formatRating(rating)}/10`;

/** A count with thousands separators. */
export const formatCount = (value: number | null | undefined): string =>
    value === null || value === undefined ? "–" : value.toLocaleString("en-GB");

const ORDINAL = new Intl.PluralRules("en-GB", { type: "ordinal" });
const SUFFIX: Record<string, string> = { one: "st", two: "nd", few: "rd" };

/** A place in a ranking: "1st", "2nd", "11th", "23rd". */
export const formatOrdinal = (value: number): string =>
    `${formatCount(value)}${SUFFIX[ORDINAL.select(value)] ?? "th"}`;

/** The word for a count: "game" for one, "games" for any other, or the
 *  plural given where it isn't an "s" ("person", "people"). Every count's
 *  word comes from here, so none is ever "1 games". */
export const plural = (count: number, one: string, many = `${one}s`): string =>
    count === 1 ? one : many;

/** A count and its word: "1 game", "1,284 games". */
export const formatCountOf = (
    count: number,
    one: string,
    many?: string
): string => `${formatCount(count)} ${plural(count, one, many)}`;

/** "1 log", "1,284 logs": a bare figure reads as a rating or a year. */
export const formatLogCount = (value: number): string =>
    formatCountOf(value, "log");

/** Messages and replies stop at 99: past that the exact figure tells a
 *  reader nothing "busy" does not, and it keeps every count one width. */
export const formatMessageCount = (value: number): string =>
    value > 99 ? "99+" : formatCount(value);

/** Hours played, trimmed of a pointless trailing zero. */
export const formatHours = (hours: number | null | undefined): string => {
    if (hours === null || hours === undefined) return "–";
    const rounded = Math.round(hours * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}h`;
};

/** How long a game takes by what sorting goes by: the main story, or the
 *  time with extras where nobody has sent one. */
export const formatTimeToBeat = (
    times: GameTimeToBeat | null | undefined
): string => formatHours(times?.hastily ?? times?.normally);

/** A percentage with no decimals, for progress bars. */
export const formatPercent = (fraction: number): string =>
    `${Math.round(fraction * 100)}%`;

/** "July 2021", for member-since lines. */
export const formatMonthYear = (iso: string | null | undefined): string =>
    iso
        ? formatter({ month: "long", year: "numeric" }, zoneFor(iso)).format(
              new Date(iso)
          )
        : "–";

/** "Sept ’26" — the tightest a month and year go, for a figure under a tile.
 *  Without the apostrophe "Aug 26" reads as the 26th of August. */
export const formatMonthYearShort = (
    iso: string | null | undefined
): string => {
    if (!iso) return "–";
    const parts = formatter(
        { month: "short", year: "2-digit" },
        zoneFor(iso)
    ).formatToParts(new Date(iso));
    const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((p) => p.type === type)?.value ?? "";
    return `${part("month")} ’${part("year")}`;
};

/** "11 Feb 2026". */
export const formatDate = (iso: string | null | undefined): string =>
    iso
        ? formatter(
              { day: "numeric", month: "short", year: "numeric" },
              zoneFor(iso)
          ).format(new Date(iso))
        : "–";

/** "11 February": a day not far off, or not long gone. */
export const formatDayMonth = (iso: string): string =>
    formatter({ day: "numeric", month: "long" }, zoneFor(iso)).format(
        new Date(iso)
    );

/** "11 Dec, 03:30", in the viewer's zone: when something happens on a day. */
export const formatDayTime = (iso: string): string =>
    formatter(
        {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        },
        displayZone
    ).format(new Date(iso));

/** "Thu 10 Dec, 19:30", in the viewer's zone: when an event starts. */
export const formatWeekdayTime = (iso: string): string =>
    formatter(
        {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        },
        displayZone
    ).format(new Date(iso));

/** A moment as a calendar shows it, in the viewer's zone: "Dec", "10",
 *  "Thu", "19:30". */
export const dateParts = (
    iso: string
): {
    month: string;
    day: string;
    year: string;
    weekday: string;
    time: string;
} => {
    const parts = formatter(
        {
            year: "numeric",
            month: "short",
            day: "numeric",
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        },
        displayZone
    ).formatToParts(new Date(iso));
    const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((p) => p.type === type)?.value ?? "";
    return {
        month: part("month"),
        day: part("day"),
        year: part("year"),
        weekday: part("weekday"),
        time: `${part("hour")}:${part("minute")}`,
    };
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * "4h ago", "2 days ago". Falls back to an absolute date past a month, where
 * relative time stops being useful.
 */
export const relativeTime = (
    iso: string | null | undefined,
    now: number = Date.now()
): string => {
    if (!iso) return "–";
    const elapsed = now - new Date(iso).getTime();
    if (elapsed < MINUTE) return "just now";
    if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m ago`;
    if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h ago`;
    const days = Math.floor(elapsed / DAY);
    if (days === 1) return "yesterday";
    if (days < 30) return `${days} days ago`;
    return formatDate(iso);
};
