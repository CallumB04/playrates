import { describe, expect, it } from "vitest";
import { firstStepFor } from "../../src/modules/onboarding/onboarding.firstSteps.js";
import type { FirstStepsRow } from "../../src/types/database.types.js";

/** Someone who has done all of it. */
const settled: FirstStepsRow = {
  user_id: "u",
  aim: "played",
  told: [],
  games: 12,
  playing: 1,
  backlog: 4,
  wishlist: 2,
  favourites: 3,
  rate_id: null,
  rate_title: null,
  rate_cover: null,
  wish_id: null,
  wish_title: null,
  wish_cover: null,
  wish_date: null,
};
const unrated = { rate_id: 7, rate_title: "Celeste", rate_cover: null };
const wished = {
  wish_id: 9,
  wish_title: "Hades II",
  wish_cover: null,
  wish_date: "2026-09-25",
};
const about = (row: Partial<FirstStepsRow>) =>
  firstStepFor({ ...settled, ...row })?.about ?? null;

describe("firstStepFor", () => {
  it("says nothing to someone who has done it all", () => {
    for (const aim of ["played", "backlog", "new", "around", null])
      expect(about({ aim })).toBeNull();
  });

  it("starts with what they came to do", () => {
    const all = { ...unrated, ...wished, playing: 0, favourites: 0 };
    expect(about({ ...all, aim: "played" })).toBe("rate");
    expect(about({ ...all, aim: "backlog" })).toBe("spin");
    expect(about({ ...all, aim: "new" })).toBe("wishlist");
    expect(about({ ...all, aim: "around" })).toBe("rate");
    expect(about({ ...all, aim: null })).toBe("rate");
  });

  it("goes on to the next once told, and never says one twice", () => {
    const row = { ...unrated, favourites: 0, playing: 0 };
    expect(about({ ...row, told: ["rate"] })).toBe("favourites");
    expect(about({ ...row, told: ["rate", "favourites"] })).toBe("spin");
    expect(about({ ...row, told: ["rate", "favourites", "spin"] })).toBeNull();
  });

  it("asks for games only of someone with few, and for a backlog or wishlist only where it's empty", () => {
    expect(about({ games: 2 })).toBe("log");
    expect(about({ aim: "backlog", backlog: 0 })).toBe("backlog");
    expect(about({ aim: "new", wishlist: 0 })).toBe("find");
  });

  it("offers the picker only with a choice to make and nothing on the go", () => {
    expect(about({ aim: "backlog", backlog: 1, playing: 0 })).toBeNull();
    expect(about({ aim: "backlog", backlog: 2, playing: 1 })).toBeNull();
    expect(about({ aim: "backlog", backlog: 2, playing: 0 })).toBe("spin");
  });
});
