import { describe, expect, it } from "vitest";
import { inTime } from "../../src/modules/games/inTime.js";

describe("inTime", () => {
  it("gives what the work comes to", async () => {
    expect(await inTime(1000, Promise.resolve(3))).toBe(3);
  });

  it("gives up on work that takes too long", async () => {
    expect(await inTime(1, new Promise(() => {}))).toBeUndefined();
  });

  it("passes on a failure that comes in time", async () => {
    await expect(inTime(1000, Promise.reject(new Error("no")))).rejects.toThrow(
      "no",
    );
  });
});
