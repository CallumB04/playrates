import { describe, expect, it } from "vitest";
import {
  chestRange,
  chestStepFor,
  chestTokens,
  daysBetween,
  MAX_CHEST_STEP,
  nextDay,
} from "@playrates/shared";

describe("a daily chest's step", () => {
  it("starts at one", () => {
    expect(chestStepFor(null, "2026-12-12")).toBe(1);
  });

  it("goes up a step for a day in a row, to five at most", () => {
    expect(chestStepFor({ day: "2026-12-11", step: 2 }, "2026-12-12")).toBe(3);
    expect(chestStepFor({ day: "2026-12-11", step: 5 }, "2026-12-12")).toBe(5);
  });

  it("goes back a step for each day missed, never below one", () => {
    expect(chestStepFor({ day: "2026-12-10", step: 4 }, "2026-12-12")).toBe(3);
    expect(chestStepFor({ day: "2026-12-08", step: 4 }, "2026-12-12")).toBe(1);
    expect(chestStepFor({ day: "2026-10-01", step: 5 }, "2026-12-12")).toBe(1);
  });

  it("stays where it is on the day it was opened", () => {
    expect(chestStepFor({ day: "2026-12-12", step: 3 }, "2026-12-12")).toBe(3);
  });
});

describe("what a chest gives", () => {
  it("stays inside its step's range, ends included", () => {
    expect(chestTokens(1, 0)).toBe(1);
    expect(chestTokens(1, 0.9999)).toBe(3);
    expect(chestTokens(MAX_CHEST_STEP, 0)).toBe(5);
    expect(chestTokens(MAX_CHEST_STEP, 0.9999)).toBe(7);
    for (let roll = 0; roll < 1; roll += 0.05) {
      const tokens = chestTokens(3, roll);
      expect(tokens).toBeGreaterThanOrEqual(3);
      expect(tokens).toBeLessThanOrEqual(5);
    }
  });

  it("keeps a step out of bounds to the nearest one", () => {
    expect(chestRange(0)).toEqual({ min: 1, max: 3 });
    expect(chestRange(9)).toEqual({ min: 5, max: 7 });
  });
});

describe("local dates", () => {
  it("counts whole days across a month and a clock change", () => {
    expect(daysBetween("2026-11-30", "2026-12-01")).toBe(1);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
  });
});
