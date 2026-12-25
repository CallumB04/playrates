import { describe, expect, it } from "vitest";
import {
  databaseFull,
  toDatabaseSize,
} from "../../src/modules/admin/databaseSize.js";

const NOW = new Date("2026-06-30T00:00:00Z");
const day = (d: string, bytes: number) => ({ day: `2026-06-${d}`, bytes });

describe("toDatabaseSize", () => {
  it("says how fast it grows and when it fills up", () => {
    const size = toDatabaseSize(400, [day("20", 300), day("29", 390)], NOW, 500);
    expect(size.perDay).toBe(10);
    expect(size.fullOn).toBe("2026-07-10");
  });

  it("holds off until there's a week to go by", () => {
    const size = toDatabaseSize(400, [day("25", 300)], NOW, 500);
    expect(size).toMatchObject({ perDay: null, fullOn: null });
    expect(toDatabaseSize(400, [], NOW, 500).perDay).toBeNull();
  });

  it("gives no date when it's shrinking, or not full for years", () => {
    expect(toDatabaseSize(300, [day("01", 400)], NOW, 500).fullOn).toBeNull();
    expect(
      toDatabaseSize(1_029, [day("01", 1_000)], NOW, 9_000_000).fullOn,
    ).toBeNull();
  });

  it("is full today once it's over", () => {
    expect(toDatabaseSize(600, [day("01", 400)], NOW, 500).fullOn).toBe(
      "2026-06-30",
    );
  });
});

describe("databaseFull", () => {
  it("speaks up from four fifths", () => {
    expect(databaseFull(399, 500)).toBeNull();
    expect(databaseFull(400, 500)).toBe(0.8);
  });
});
