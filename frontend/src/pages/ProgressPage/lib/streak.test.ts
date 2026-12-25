import { describe, expect, it } from "vitest";
import { isAtRisk, weeksByMonth } from "./streak";

// Local time: the 24th is a Thursday, the 25th a Friday.
const thursday = new Date(2026, 11, 24, 12);
const friday = new Date(2026, 11, 25, 12);

describe("isAtRisk", () => {
    it("warns from Friday when the week is still empty", () => {
        const streak = { thisWeek: false, weeks: 4 };
        expect(isAtRisk(streak, thursday)).toBe(false);
        expect(isAtRisk(streak, friday)).toBe(true);
    });

    it("says nothing once the week is kept, or with no streak to lose", () => {
        expect(isAtRisk({ thisWeek: true, weeks: 4 }, friday)).toBe(false);
        expect(isAtRisk({ thisWeek: false, weeks: 0 }, friday)).toBe(false);
    });
});

describe("weeksByMonth", () => {
    it("puts each week under its month, in order", () => {
        const week = (day: string) => ({ week: day, state: "active" as const });
        const months = weeksByMonth([
            week("2026-10-26"),
            week("2026-11-02"),
            week("2026-11-09"),
        ]);
        expect(months.map((m) => [m.label, m.weeks.length])).toEqual([
            ["Oct", 1],
            ["Nov", 2],
        ]);
    });

    it("has no months without any weeks", () => {
        expect(weeksByMonth([])).toEqual([]);
    });
});
