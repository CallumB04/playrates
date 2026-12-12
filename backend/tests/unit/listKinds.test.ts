import { describe, expect, it } from "vitest";
import {
  kindFrom,
  sortByTier,
  toListKind,
  toTier,
} from "../../src/modules/lists/lists.mapper.js";

describe("a list's kind", () => {
  it("takes the kind asked for over ranked", () => {
    expect(kindFrom({ kind: "tier", ranked: true }, "list")).toBe("tier");
  });

  it("reads ranked alone, from an older tab, as before", () => {
    expect(kindFrom({ ranked: true }, "list")).toBe("ranked");
    expect(kindFrom({ ranked: false }, "ranked")).toBe("list");
  });

  it("never turns a tier list plain for an older tab's ranked off", () => {
    expect(kindFrom({ ranked: false }, "tier")).toBe("tier");
    expect(kindFrom({ ranked: true }, "tier")).toBe("ranked");
  });

  it("keeps the kind when an edit says nothing of it", () => {
    expect(kindFrom({}, "tier")).toBe("tier");
  });

  it("reads a kind it doesn't know, or a tier, as nothing special", () => {
    expect(toListKind("bracket")).toBe("list");
    expect(toListKind("tier")).toBe("tier");
    expect(toTier("e")).toBeNull();
    expect(toTier(null)).toBeNull();
    expect(toTier("s")).toBe("s");
  });
});

describe("tier order", () => {
  it("puts the best tier first and the unplaced last, keeping each tier's order", () => {
    const games = [
      { id: 1, tier: null },
      { id: 2, tier: "c" as const },
      { id: 3, tier: "s" as const },
      { id: 4, tier: "c" as const },
      { id: 5, tier: "s" as const },
    ];
    expect(sortByTier(games).map((g) => g.id)).toEqual([3, 5, 2, 4, 1]);
  });
});
