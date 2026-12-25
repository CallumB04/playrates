import { describe, expect, it } from "vitest";
import { daysLeft } from "./daysLeft";

const now = Date.parse("2026-12-23T12:00:00Z");

describe("daysLeft", () => {
    it("counts a part of a day as a whole one", () => {
        expect(daysLeft("2026-12-25T18:00:00Z", now)).toBe(3);
    });

    it("never says none are left, even just past the end", () => {
        expect(daysLeft("2026-12-23T11:00:00Z", now)).toBe(1);
    });
});
