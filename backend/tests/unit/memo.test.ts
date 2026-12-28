import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoFor } from "../../src/lib/memo.js";

describe("memoFor", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("asks once while the answer is fresh, and again after", async () => {
    let n = 0;
    const get = memoFor(60_000, async () => ++n);
    expect(await get()).toBe(1);
    expect(await get()).toBe(1);
    vi.advanceTimersByTime(60_001);
    expect(await get()).toBe(2);
  });

  it("gives the last good answer when a fresh one can't be had, then tries again", async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("first")
      .mockRejectedValueOnce(new Error("statement timeout"))
      .mockResolvedValueOnce("second");
    const get = memoFor(60_000, load);
    await get();
    vi.advanceTimersByTime(60_001);
    expect(await get()).toBe("first");
    expect(await get()).toBe("first");
    expect(load).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(30_001);
    expect(await get()).toBe("second");
  });

  it("fails when there has never been an answer, and keeps no failure", async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce("up");
    const get = memoFor(60_000, load);
    await expect(get()).rejects.toThrow("down");
    expect(await get()).toBe("up");
  });
});
