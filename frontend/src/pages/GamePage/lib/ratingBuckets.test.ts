import { describe, expect, it } from "vitest";
import {
    BUCKET_COUNT,
    bucketAt,
    bucketOf,
    bucketRating,
    bucketReadout,
    medianOf,
} from "./ratingBuckets";

describe("bucketOf", () => {
    /* The bug this pins: width_bucket counted from zero, so every rating drew
       one bar to the right of where it reads, and 10 shared the 9.5s' bar. */
    it("gives each half point its own bar, 0.5 first and 10 last", () => {
        expect(bucketOf(0.5)).toBe(0);
        expect(bucketOf(5)).toBe(9);
        expect(bucketOf(9.5)).toBe(18);
        expect(bucketOf(10)).toBe(BUCKET_COUNT - 1);
    });
});

describe("medianOf", () => {
    const only = (rating: number): number[] => {
        const buckets = new Array<number>(BUCKET_COUNT).fill(0);
        buckets[bucketOf(rating)] = 1;
        return buckets;
    };

    it("reads a bucket as its upper edge, the only rating it can hold", () => {
        expect(medianOf(only(0.5))).toBe(0.5);
        expect(medianOf(only(6.5))).toBe(6.5);
        expect(medianOf(only(9.5))).toBe(9.5);
        expect(medianOf(only(10))).toBe(10);
    });

    it("takes the lower of two middles, so it lands on a real rating", () => {
        const buckets = new Array<number>(BUCKET_COUNT).fill(0);
        buckets[bucketOf(4)] = 1;
        buckets[bucketOf(8)] = 1;
        expect(medianOf(buckets)).toBe(4);
    });

    it("has no median without a rating", () => {
        expect(medianOf(new Array<number>(BUCKET_COUNT).fill(0))).toBeNull();
    });
});

describe("bucketAt", () => {
    it("finds the bar under a point across the chart", () => {
        expect(bucketAt(0)).toBe(0);
        expect(bucketAt(0.049)).toBe(0);
        expect(bucketAt(0.05)).toBe(1);
        expect(bucketAt(0.99)).toBe(BUCKET_COUNT - 1);
    });

    it("keeps to the chart when the pointer lands on its edge or past it", () => {
        expect(bucketAt(1)).toBe(BUCKET_COUNT - 1);
        expect(bucketAt(-0.1)).toBe(0);
        expect(bucketAt(1.2)).toBe(BUCKET_COUNT - 1);
    });
});

describe("bucketRating", () => {
    it("is the rating each bar holds, round trip with bucketOf", () => {
        for (let i = 0; i < BUCKET_COUNT; i++) {
            expect(bucketOf(bucketRating(i))).toBe(i);
        }
        expect(bucketRating(0)).toBe(0.5);
        expect(bucketRating(BUCKET_COUNT - 1)).toBe(10);
    });
});

describe("bucketReadout", () => {
    it("counts people and their share of every rating", () => {
        expect(bucketReadout(12, 48)).toEqual({
            people: "12 people",
            share: "25%",
        });
    });

    it("says one person rather than one people", () => {
        expect(bucketReadout(1, 4).people).toBe("1 person");
    });

    it("says no one for an empty bar, and 0%", () => {
        expect(bucketReadout(0, 10)).toEqual({
            people: "No one yet",
            share: "0%",
        });
        expect(bucketReadout(0, 0).share).toBe("0%");
    });

    it("never shows a rating someone gave as 0%", () => {
        expect(bucketReadout(1, 1000).share).toBe("<1%");
        expect(bucketReadout(5, 1000).share).toBe("1%");
    });
});
