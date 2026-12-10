import { describe, expect, it } from "vitest";
import { ratingAfter } from "./categoryRating";

describe("ratingAfter", () => {
    it("makes the average the rating when there isn't one", () => {
        expect(ratingAfter(7.5, null, "keep")).toBe(7.5);
    });

    it("replaces a different rating when asked to use the average", () => {
        expect(ratingAfter(7.5, 9, "average")).toBe(7.5);
    });

    it("leaves a different rating alone when asked to keep it", () => {
        expect(ratingAfter(7.5, 9, "keep")).toBeUndefined();
    });

    it("sets the same rating again when the two agree", () => {
        expect(ratingAfter(8, 8, "keep")).toBe(8);
    });
});
