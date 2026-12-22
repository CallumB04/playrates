import { describe, expect, it } from "vitest";
import { afterLogging } from "../../src/modules/wrapped/afterLogging.js";

const build = () => {
  const told: string[] = [];
  const inner = {
    async save(_userId: string, game: number) {
      if (game < 0) throw new Error("refused");
      return game * 2;
    },
    async patch(userId: string, game: number): Promise<number> {
      return this.save(userId, game);
    },
    async read(userId: string) {
      return userId;
    },
  };
  const service = afterLogging(inner, ["save", "patch"], (userId) =>
    told.push(userId),
  );
  return { service, told };
};

describe("afterLogging", () => {
  it("answers as the service does, then says whose games they were", async () => {
    const { service, told } = build();
    expect(await service.save("member", 4)).toBe(8);
    expect(told).toEqual(["member"]);
  });

  it("says so once for a method that calls another", async () => {
    const { service, told } = build();
    expect(await service.patch("member", 4)).toBe(8);
    expect(told).toEqual(["member"]);
  });

  it("says nothing of a write that failed, or of a read", async () => {
    const { service, told } = build();
    await expect(service.save("member", -1)).rejects.toThrow("refused");
    await service.read("member");
    expect(told).toEqual([]);
  });
});
