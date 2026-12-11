import { describe, expect, it, vi } from "vitest";
import {
  fillTimesToBeat,
  needsTimeToBeat,
} from "../../src/modules/games/timeToBeat.js";

const now = new Date("2026-12-11T12:00:00Z");
const row = {
  igdb_id: 10,
  release_date: "2020-01-01",
  time_to_beat_count: null,
  time_to_beat_checked_at: null,
};

describe("needsTimeToBeat", () => {
  it("asks about a released game with no times that nobody has asked about", () => {
    expect(needsTimeToBeat(row, now)).toBe(true);
  });

  it("leaves a game alone that has times, or isn't from IGDB", () => {
    expect(needsTimeToBeat({ ...row, time_to_beat_count: 3 }, now)).toBe(false);
    expect(needsTimeToBeat({ ...row, igdb_id: null }, now)).toBe(false);
  });

  it("doesn't ask about a game that isn't out, which can't have any", () => {
    expect(needsTimeToBeat({ ...row, release_date: "2027-03-01" }, now)).toBe(
      false,
    );
    expect(needsTimeToBeat({ ...row, release_date: null }, now)).toBe(false);
  });

  it("asks again a week after IGDB last had none", () => {
    const at = (iso: string) => ({ ...row, time_to_beat_checked_at: iso });
    expect(needsTimeToBeat(at("2026-12-08T12:00:00Z"), now)).toBe(false);
    expect(needsTimeToBeat(at("2026-12-01T12:00:00Z"), now)).toBe(true);
  });
});

describe("fillTimesToBeat", () => {
  const repo = () => ({
    setTimesToBeat: vi.fn(async (rows: unknown[]) => rows.length),
    markTimesToBeatChecked: vi.fn(async () => {}),
  });

  it("keeps what IGDB has and marks every game asked about", async () => {
    const times = {
      externalId: 10,
      hastily: 1,
      normally: 2,
      completely: 3,
      count: 4,
    };
    const provider = { timesToBeatOf: vi.fn(async () => [times]) };
    const r = repo();

    const result = await fillTimesToBeat(provider, r, [
      { id: 1, igdb_id: 10 },
      { id: 2, igdb_id: 20 },
      { id: 3, igdb_id: null },
    ]);

    expect(result).toEqual({ asked: 2, filled: 1 });
    expect(provider.timesToBeatOf).toHaveBeenCalledWith([10, 20]);
    expect(r.setTimesToBeat).toHaveBeenCalledWith([times]);
    expect(r.markTimesToBeatChecked).toHaveBeenCalledWith([1, 2]);
  });

  it("asks nothing when no game is from IGDB", async () => {
    const provider = { timesToBeatOf: vi.fn(async () => []) };
    const r = repo();
    expect(
      await fillTimesToBeat(provider, r, [{ id: 3, igdb_id: null }]),
    ).toEqual({ asked: 0, filled: 0 });
    expect(provider.timesToBeatOf).not.toHaveBeenCalled();
  });

  it("writes nothing when IGDB has none, but still marks them asked", async () => {
    const provider = { timesToBeatOf: vi.fn(async () => []) };
    const r = repo();
    await fillTimesToBeat(provider, r, [{ id: 1, igdb_id: 10 }]);
    expect(r.setTimesToBeat).not.toHaveBeenCalled();
    expect(r.markTimesToBeatChecked).toHaveBeenCalledWith([1]);
  });
});
