import { afterEach, describe, expect, it } from "vitest";
import {
    capitalise,
    formatCount,
    formatOrdinal,
    formatMessageCount,
    formatDate,
    formatFraction,
    formatHours,
    formatCountOf,
    formatLogCount,
    plural,
    formatMonthYear,
    formatMonthYearShort,
    formatPercent,
    formatAverageRating,
    formatRating,
    formatRatingOutOfTen,
    formatRelease,
    formatWait,
    formatReleaseShort,
    relativeTime,
    releaseYear,
    setDisplayTimeZone,
    formatDayTime,
    formatWeekdayTime,
    dateParts,
    timeZones,
    todayIsoDate,
} from "./format";
import { cn } from "./cn";

afterEach(() => setDisplayTimeZone("UTC"));

describe("the display time zone", () => {
    it("renders a timestamp in the zone that was set", () => {
        const lateUtc = "2026-02-11T23:30:00Z";

        setDisplayTimeZone("UTC");
        expect(formatDate(lateUtc)).toBe("11 Feb 2026");

        setDisplayTimeZone("Australia/Sydney");
        expect(formatDate(lateUtc)).toBe("12 Feb 2026");
    });

    it("leaves a date-only value where it was picked", () => {
        // A finish date is a day, not an instant, so no zone may move it.
        setDisplayTimeZone("Pacific/Kiritimati");
        expect(formatDate("2026-02-11")).toBe("11 Feb 2026");

        setDisplayTimeZone("Pacific/Midway");
        expect(formatDate("2026-02-11")).toBe("11 Feb 2026");
    });

    it("carries the zone into the month-and-year line too", () => {
        setDisplayTimeZone("Pacific/Auckland");
        expect(formatMonthYear("2021-06-30T23:00:00Z")).toBe("July 2021");
    });

    it("lists zones the runtime can actually format with", () => {
        const zones = timeZones();
        expect(zones.length).toBeGreaterThan(0);
        expect(zones).toContain("Europe/London");
    });
});

describe("capitalise", () => {
    it("uppercases the first character", () => {
        expect(capitalise("finished")).toBe("Finished");
    });

    it("leaves an already-capitalised word alone", () => {
        expect(capitalise("Steam")).toBe("Steam");
    });

    it("handles an empty string", () => {
        expect(capitalise("")).toBe("");
    });
});

describe("releaseYear", () => {
    it("takes the year from an ISO date", () => {
        expect(releaseYear("2015-05-18")).toBe("2015");
    });

    it("falls back for a missing date", () => {
        expect(releaseYear(null)).toBe("–");
        expect(releaseYear(undefined)).toBe("–");
    });
});

describe("formatRating", () => {
    it("drops the decimals a rating doesn't need", () => {
        expect(formatRating(10)).toBe("10");
        expect(formatRating(9.5)).toBe("9.5");
        expect(formatRating(9)).toBe("9");
        expect(formatRating(0.5)).toBe("0.5");
    });

    it("keeps two where someone's mean across logs has them", () => {
        expect(formatRating(8.25)).toBe("8.25");
        expect(formatRating(8.333)).toBe("8.33");
    });

    it("renders an em dash when there is no rating", () => {
        expect(formatRating(null)).toBe("–");
        expect(formatRating(undefined)).toBe("–");
    });
});

describe("formatAverageRating", () => {
    it("always renders two decimals, since an average can land anywhere", () => {
        expect(formatAverageRating(8.3)).toBe("8.30");
        expect(formatAverageRating(9)).toBe("9.00");
        expect(formatAverageRating(8.364)).toBe("8.36");
    });

    it("renders an en dash when there is no average", () => {
        expect(formatAverageRating(null)).toBe("–");
        expect(formatAverageRating(undefined)).toBe("–");
    });
});

describe("formatRatingOutOfTen", () => {
    it("carries the scale with the figure", () => {
        expect(formatRatingOutOfTen(8.25)).toBe("8.25/10");
        expect(formatRatingOutOfTen(10)).toBe("10/10");
        expect(formatRatingOutOfTen(8.5)).toBe("8.5/10");
    });

    it("renders a bare em dash rather than an unrated /10", () => {
        expect(formatRatingOutOfTen(null)).toBe("–");
        expect(formatRatingOutOfTen(undefined)).toBe("–");
    });
});

describe("formatReleaseShort", () => {
    it("gives the day and month", () => {
        expect(formatReleaseShort("2026-03-12")).toBe("12 Mar");
    });

    it("says TBA when there is no date", () => {
        expect(formatReleaseShort(null)).toBe("TBA");
        expect(formatReleaseShort(undefined)).toBe("TBA");
        expect(formatReleaseShort("")).toBe("TBA");
    });

    /* IGDB parks "2027" on 31 Dec: shown as a day, most upcoming games
       came out on New Year's Eve. */
    it("says only as much as is known, never the period's last day", () => {
        expect(formatReleaseShort("2027-12-31", "year")).toBe("2027");
        expect(formatReleaseShort("2027-03-31", "quarter")).toBe("Q1 2027");
        expect(formatReleaseShort("2027-09-30", "quarter")).toBe("Q3 2027");
        expect(formatReleaseShort("2027-03-31", "month")).toBe("Mar 2027");
        expect(formatReleaseShort("2027-03-12", "day")).toBe("12 Mar");
    });
});

describe("formatRelease", () => {
    it("spells out as much of the date as is known", () => {
        expect(formatRelease("2026-11-06")).toBe("6 Nov 2026");
        expect(formatRelease("2027-03-31", "month")).toBe("March 2027");
        expect(formatRelease("2027-03-31", "quarter")).toBe("Q1 2027");
        expect(formatRelease("2027-12-31", "year")).toBe("2027");
    });
});

describe("formatHours", () => {
    it("trims a pointless trailing zero", () => {
        expect(formatHours(52)).toBe("52h");
        expect(formatHours(52.5)).toBe("52.5h");
        expect(formatHours(52.04)).toBe("52h");
    });

    it("renders an em dash when unknown", () => {
        expect(formatHours(null)).toBe("–");
    });
});

describe("formatFraction", () => {
    it("renders completed over total", () => {
        expect(formatFraction(46, 52)).toBe("46/52");
        expect(formatFraction(0, 52)).toBe("0/52");
    });

    it("renders an em dash when there is no total to be a fraction of", () => {
        expect(formatFraction(46, null)).toBe("–");
        expect(formatFraction(46, 0)).toBe("–");
        expect(formatFraction(null, 52)).toBe("–");
    });
});

describe("formatMessageCount", () => {
    it("counts up to 99, then says 99+", () => {
        expect(formatMessageCount(0)).toBe("0");
        expect(formatMessageCount(99)).toBe("99");
        expect(formatMessageCount(100)).toBe("99+");
        expect(formatMessageCount(4321)).toBe("99+");
    });
});

describe("todayIsoDate", () => {
    /* 21:30 UTC on 12 Oct is already the 13th further east. */
    const lateEvening = new Date("2026-10-12T21:30:00Z");

    it("is the day where the viewer is, not in UTC", () => {
        setDisplayTimeZone("Europe/London");
        expect(todayIsoDate(lateEvening)).toBe("2026-10-12");
        setDisplayTimeZone("Europe/Tallinn");
        expect(todayIsoDate(lateEvening)).toBe("2026-10-13");
    });

    it("pads to the shape a date field takes", () => {
        setDisplayTimeZone("UTC");
        expect(todayIsoDate(new Date("2026-03-04T12:00:00Z"))).toBe(
            "2026-03-04"
        );
    });
});

describe("plural", () => {
    it("says one for one and the plural for any other count, nought included", () => {
        expect(plural(1, "game")).toBe("game");
        expect(plural(0, "game")).toBe("games");
        expect(plural(2, "person", "people")).toBe("people");
    });

    it("puts the count before its word", () => {
        expect(formatCountOf(1, "reply", "replies")).toBe("1 reply");
        expect(formatCountOf(2400, "review")).toBe("2,400 reviews");
    });
});

describe("formatLogCount", () => {
    it("says logs, one to a person's console", () => {
        expect(formatLogCount(1)).toBe("1 log");
        expect(formatLogCount(3)).toBe("3 logs");
        expect(formatLogCount(1284)).toBe("1,284 logs");
    });
});

describe("formatOrdinal", () => {
    it("gives each place its suffix, the teens included", () => {
        expect(
            [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map(formatOrdinal)
        ).toEqual([
            "1st",
            "2nd",
            "3rd",
            "4th",
            "11th",
            "12th",
            "13th",
            "21st",
            "22nd",
            "23rd",
            "101st",
        ]);
    });
});

describe("formatCount", () => {
    it("groups thousands", () => {
        expect(formatCount(184662)).toBe("184,662");
        expect(formatCount(0)).toBe("0");
    });

    it("renders an em dash when the count is unknown", () => {
        expect(formatCount(null)).toBe("–");
        expect(formatCount(undefined)).toBe("–");
    });
});

describe("formatPercent", () => {
    it("rounds to whole percent", () => {
        expect(formatPercent(0)).toBe("0%");
        expect(formatPercent(0.305)).toBe("31%");
        expect(formatPercent(1)).toBe("100%");
    });
});

describe("formatMonthYear", () => {
    it("spells the month for a member-since line", () => {
        expect(formatMonthYear("2021-07-04T09:00:00Z")).toBe("July 2021");
    });

    it("renders an em dash when there is no date", () => {
        expect(formatMonthYear(null)).toBe("–");
    });
});

describe("formatMonthYearShort", () => {
    it("marks the year as elided, so it cannot read as a day", () => {
        expect(formatMonthYearShort("2026-08-14T12:00:00Z")).toBe("Aug ’26");
    });

    it("renders an em dash when there is no date", () => {
        expect(formatMonthYearShort(null)).toBe("–");
    });
});

describe("formatDate", () => {
    it("renders a short absolute date", () => {
        expect(formatDate("2026-02-11T00:00:00Z")).toBe("11 Feb 2026");
    });

    it("renders an em dash when there is no date", () => {
        expect(formatDate(undefined)).toBe("–");
    });
});

describe("formatDayTime", () => {
    it("gives the day and the time in the viewer's zone", () => {
        expect(formatDayTime("2026-12-11T03:30:00Z")).toBe("11 Dec, 03:30");
        setDisplayTimeZone("America/Los_Angeles");
        expect(formatDayTime("2026-12-11T03:30:00Z")).toBe("10 Dec, 19:30");
    });
});

describe("formatWeekdayTime", () => {
    it("gives the weekday, the day and the time in the viewer's zone", () => {
        setDisplayTimeZone("America/Los_Angeles");
        expect(formatWeekdayTime("2026-12-11T03:30:00Z")).toBe(
            "Thu 10 Dec, 19:30"
        );
    });
});

describe("dateParts", () => {
    it("splits a moment the way a calendar shows it, in the viewer's zone", () => {
        setDisplayTimeZone("America/Los_Angeles");
        expect(dateParts("2026-12-11T03:30:00Z")).toEqual({
            month: "Dec",
            day: "10",
            year: "2026",
            weekday: "Thu",
            time: "19:30",
        });
    });
});

describe("relativeTime", () => {
    const now = Date.parse("2026-09-20T12:00:00Z");

    it("counts minutes, hours and days", () => {
        expect(relativeTime("2026-09-20T11:59:30Z", now)).toBe("just now");
        expect(relativeTime("2026-09-20T11:30:00Z", now)).toBe("30m ago");
        expect(relativeTime("2026-09-20T08:00:00Z", now)).toBe("4h ago");
        expect(relativeTime("2026-09-19T08:00:00Z", now)).toBe("yesterday");
        expect(relativeTime("2026-09-15T12:00:00Z", now)).toBe("5 days ago");
    });

    it("falls back to an absolute date past a month", () => {
        expect(relativeTime("2026-02-11T12:00:00Z", now)).toBe("11 Feb 2026");
    });

    it("treats the 29-day boundary as relative and the 30th as absolute", () => {
        expect(relativeTime("2026-08-23T12:00:00Z", now)).toBe("28 days ago");
        expect(relativeTime("2026-08-21T12:00:00Z", now)).toBe("21 Aug 2026");
    });

    it("renders an em dash when there is no timestamp", () => {
        expect(relativeTime(null, now)).toBe("–");
    });
});

describe("cn", () => {
    it("joins truthy class names", () => {
        expect(cn("a", "b")).toBe("a b");
    });

    it("drops falsy values, so conditionals do not leak 'false' into class", () => {
        expect(cn("a", false, null, undefined, "b")).toBe("a b");
    });

    it("drops the empty string rather than doubling a space", () => {
        expect(cn("a", "", "b")).toBe("a b");
    });

    it("returns an empty string when nothing survives", () => {
        expect(cn(false, undefined)).toBe("");
    });
});

describe("formatWait", () => {
    it("says hours and minutes, then minutes alone", () => {
        expect(formatWait((5 * 60 + 12) * 60_000)).toBe("5h 12m");
        expect(formatWait(60 * 60_000)).toBe("1h 0m");
        expect(formatWait(12 * 60_000)).toBe("12m");
    });

    it("never says nothing is left while something is", () => {
        expect(formatWait(5_000)).toBe("1m");
        expect(formatWait(0)).toBe("1m");
    });
});
