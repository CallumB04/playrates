import { describe, expect, it } from "vitest";
import {
    dateOrderOf,
    ratingExamples,
    scaleOf,
    toDate,
    toHours,
    toRating,
} from "./values";

describe("ratings", () => {
    it("picks a spread of ratings to show, highest first", () => {
        expect(ratingExamples(["3", " 8", "8", "", "5"])).toEqual([
            "8",
            "5",
            "3",
        ]);
        expect(
            ratingExamples(["1", "2", "3", "4", "5", "6", "7", "★★"])
        ).toEqual(["7", "5", "2", "★★"]);
    });

    it("converts a rating on any scale, not only the common ones", () => {
        expect(toRating("16", 20)).toBe(8);
        expect(toRating("3", 4)).toBe(7.5);
    });

    it("guesses the scale from the highest rating", () => {
        expect(scaleOf(["4", "3.5", ""])).toBe(5);
        expect(scaleOf(["8", "x"])).toBe(10);
        expect(scaleOf(["85"])).toBe(100);
        expect(scaleOf([])).toBe(5);
    });

    it("turns any scale into half points out of 10", () => {
        expect(toRating("4", 5)).toBe(8);
        expect(toRating("3,5", 5)).toBe(7);
        expect(toRating("7.3", 10)).toBe(7.5);
        expect(toRating("86", 100)).toBe(8.5);
        expect(toRating("1", 100)).toBe(0.5);
        expect(toRating("12", 10)).toBe(10);
    });

    it("reads a rating with its own scale, and stars", () => {
        expect(toRating("3/5", 10)).toBe(6);
        expect(toRating("★★★★½", 10)).toBe(9);
    });

    it("has none for a blank, a nought or a word", () => {
        expect(toRating("", 10)).toBeNull();
        expect(toRating("0", 10)).toBeNull();
        expect(toRating("great", 10)).toBeNull();
    });
});

describe("toHours", () => {
    it("reads hours however they're written", () => {
        expect(toHours("12")).toBe(12);
        expect(toHours("12.25")).toBe(12.3);
        expect(toHours("12h 30m")).toBe(12.5);
        expect(toHours("45m")).toBe(0.8);
        expect(toHours("3:15")).toBe(3.3);
        expect(toHours("1,5")).toBe(1.5);
    });

    it("has none for a blank or a word", () => {
        expect(toHours(" ")).toBeNull();
        expect(toHours("lots")).toBeNull();
    });
});

describe("dates", () => {
    it("works out which way round numeric dates go, British unless shown", () => {
        expect(dateOrderOf(["2024-01-01", "03/04/2024", "25/12/2023"])).toBe(
            "dmy"
        );
        expect(dateOrderOf(["12/25/2023"])).toBe("mdy");
        expect(dateOrderOf(["03/04/2024"])).toBe("dmy");
    });

    it("reads ISO, numeric and written dates", () => {
        expect(toDate("2024-03-01", "dmy")).toBe("2024-03-01");
        expect(toDate("2024/3/1 10:00", "dmy")).toBe("2024-03-01");
        expect(toDate("01/03/2024", "dmy")).toBe("2024-03-01");
        expect(toDate("01/03/2024", "mdy")).toBe("2024-01-03");
        expect(toDate("1.3.99", "dmy")).toBe("1999-03-01");
        expect(toDate("5-6-07", "dmy")).toBe("2007-06-05");
        expect(toDate("1st March 2024", "dmy")).toBe("2024-03-01");
        expect(toDate("March 1, 2024", "dmy")).toBe("2024-03-01");
    });

    it("has none for a date that doesn't exist or isn't one", () => {
        expect(toDate("31/02/2024", "dmy")).toBeNull();
        expect(toDate("2024-13-01", "dmy")).toBeNull();
        expect(toDate("someday", "dmy")).toBeNull();
        expect(toDate("March 2024", "dmy")).toBeNull();
    });
});
