import { describe, expect, it } from "vitest";
import { ratingAfter, runningAverage } from "./categoryRating";

describe("runningAverage", () => {
    it("is the scores so far, to the nearest half point", () => {
        expect(runningAverage({ gameplay: 9 })).toBe(9);
        expect(runningAverage({ gameplay: 9, story: 6 })).toBe(7.5);
        expect(runningAverage({ gameplay: 9, story: 8, art: 6 })).toBe(7.5);
    });

    it("is none before anything is scored", () => {
        expect(runningAverage({})).toBeNull();
    });
});

describe("ratingAfter", () => {
    it("makes the average the rating when there isn't one", () => {
        expect(ratingAfter(7.5, null, false)).toBe(7.5);
    });

    it("replaces a different rating when the switch says to", () => {
        expect(ratingAfter(7.5, 9, true)).toBe(7.5);
    });

    it("leaves a different rating alone when it doesn't", () => {
        expect(ratingAfter(7.5, 9, false)).toBeUndefined();
    });

    it("sets the same rating again when the two agree", () => {
        expect(ratingAfter(8, 8, false)).toBe(8);
    });
});
