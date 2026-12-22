import { describe, expect, it } from "vitest";
import type { Wrapped } from "@playrates/shared";
import {
  formatHours,
  formatRating,
  monthName,
  plural,
  toWrapped,
  toWrappedFigures,
  wrappedStats,
  wrappedSummary,
  type WrappedFigures,
  type WrappedRow,
} from "../../src/modules/wrapped/wrapped.mapper.js";

const game = { id: 1, title: "Hades", cover_url: "c.jpg", box_art_url: null };

const row = (overrides: Partial<WrappedRow> = {}): WrappedRow => ({
  gamesLogged: 4,
  gamesFinished: 2,
  hoursPlayed: "35.25",
  months: [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1, 0],
  busiestMonth: 3,
  topRated: [{ ...game, box_art_url: "box.jpg", rating: "8.75" }],
  topPlatform: { slug: "steam", name: "Steam", games: 2 },
  topGenre: { slug: "rpg", name: "RPG", games: 3 },
  longest: { ...game, hours: "20.5" },
  firstFinished: game,
  lastFinished: null,
  hoursBeat: 82,
  hoursCompared: 50,
  played: [
    {
      ...game,
      hours: "12.5",
      rating: "8.50",
      finished: true,
      months: [3, 4],
      systems: ["steam"],
      genres: ["rpg"],
    },
    {
      ...game,
      id: 2,
      hours: null,
      rating: null,
      finished: false,
      months: [11],
      systems: [],
      genres: [],
    },
  ],
  ...overrides,
});

const figures = (overrides: Partial<WrappedRow> = {}): WrappedFigures =>
  toWrappedFigures(row(overrides));

describe("Wrapped's figures", () => {
  it("reads each game of the year's hours and rating as numbers, or none", () => {
    expect(figures().played).toEqual([
      {
        id: 1,
        title: "Hades",
        coverUrl: "c.jpg",
        hours: 12.5,
        rating: 8.5,
        finished: true,
        months: [3, 4],
        systems: ["steam"],
        genres: ["rpg"],
      },
      {
        id: 2,
        title: "Hades",
        coverUrl: "c.jpg",
        hours: null,
        rating: null,
        finished: false,
        months: [11],
        systems: [],
        genres: [],
      },
    ]);
  });

  it("turns the function's numbers and games into the shared shape", () => {
    expect(figures()).toMatchObject({
      hoursPlayed: 35.3,
      topRated: [{ id: 1, title: "Hades", coverUrl: "box.jpg", rating: 8.75 }],
      longest: { coverUrl: "c.jpg", hours: 20.5 },
      firstFinished: {
        id: 1,
        title: "Hades",
        coverUrl: "c.jpg",
        startedOn: null,
        finishedOn: null,
      },
      lastFinished: null,
    });
  });

  it("carries when the first was started and the last finished", () => {
    const f = figures({
      firstFinished: {
        ...game,
        started_on: "2026-01-04",
        finished_on: "2026-02-01",
      },
      lastFinished: {
        ...game,
        id: 2,
        started_on: null,
        finished_on: "2026-12-01",
      },
    });
    expect(f.firstFinished?.startedOn).toBe("2026-01-04");
    expect(f.lastFinished).toMatchObject({
      startedOn: null,
      finishedOn: "2026-12-01",
    });
  });

  it("reads an empty year as noughts", () => {
    expect(figures({ hoursPlayed: null, months: null })).toMatchObject({
      hoursPlayed: 0,
      months: Array(12).fill(0),
    });
  });

  it("tells the story from three games, and only the counts below", () => {
    expect(toWrapped("ana", 2026, figures()).eligible).toBe(true);
    const thin = toWrapped("ana", 2026, figures({ gamesLogged: 2 }));
    expect(thin).toMatchObject({
      eligible: false,
      gamesLogged: 2,
      gamesFinished: 2,
      busiestMonth: null,
      topRated: [],
      topPlatform: null,
      longest: null,
      firstFinished: null,
      hoursBeat: null,
    });
    expect(thin).not.toHaveProperty("hoursCompared");
  });

  it("compares hours only with fifty members or more", () => {
    expect(toWrapped("ana", 2026, figures()).hoursBeat).toBe(82);
    expect(
      toWrapped("ana", 2026, figures({ hoursCompared: 49 })).hoursBeat,
    ).toBeNull();
  });
});

describe("Wrapped's words", () => {
  const wrapped = (overrides: Partial<Wrapped> = {}): Wrapped => ({
    ...toWrapped("ana", 2026, figures()),
    ...overrides,
  });

  it("counts in the singular and the plural", () => {
    expect(plural(1, "game")).toBe("1 game");
    expect(plural(1200, "game")).toBe("1,200 games");
  });

  it("drops the tenth of an hour once it's noise", () => {
    expect(formatHours(9.5)).toBe("9.5");
    expect(formatHours(563.5)).toBe("564");
    expect(formatHours(1234)).toBe("1,234");
  });

  it("gives a rating as given, a mean to two places", () => {
    expect(formatRating(10)).toBe("10");
    expect(formatRating(8.875)).toBe("8.88");
  });

  it("names a month", () => {
    expect(monthName(1)).toBe("January");
    expect(monthName(12)).toBe("December");
    expect(monthName(13)).toBe("");
  });

  it("sums up a year with only what it has", () => {
    expect(wrappedSummary(wrapped())).toBe(
      "ana’s PlayRates Wrapped 2026: 4 games played, 2 games finished and 35 hours.",
    );
    expect(wrappedSummary(wrapped({ gamesFinished: 0, hoursPlayed: 1 }))).toBe(
      "ana’s PlayRates Wrapped 2026: 4 games played and 1 hour.",
    );
    expect(
      wrappedSummary(
        wrapped({ gamesLogged: 1, gamesFinished: 0, hoursPlayed: 0 }),
      ),
    ).toBe("ana’s PlayRates Wrapped 2026: 1 game played.");
  });

  it("lists every figure the picture shows, in order", () => {
    expect(wrappedStats(wrapped())).toEqual([
      { key: "played", value: "4", label: "games played" },
      { key: "finished", value: "2", label: "games finished" },
      { key: "hours", value: "35", label: "hours played" },
      { key: "busiest", value: "March", label: "busiest month" },
      { key: "platform", value: "Steam", label: "most played on" },
      { key: "genre", value: "RPG", label: "top genre" },
      { key: "beat", value: "82%", label: "of members played fewer hours" },
    ]);
  });

  it("leaves out a missing figure rather than drawing a nought", () => {
    const stats = wrappedStats(
      wrapped({
        gamesLogged: 1,
        gamesFinished: 1,
        hoursPlayed: 1,
        busiestMonth: null,
        topPlatform: null,
        topGenre: null,
        hoursBeat: 0,
      }),
    );
    expect(stats).toEqual([
      { key: "played", value: "1", label: "game played" },
      { key: "finished", value: "1", label: "game finished" },
      { key: "hours", value: "1", label: "hour played" },
    ]);
    expect(
      wrappedStats(
        wrapped({ gamesFinished: 0, hoursPlayed: 0, hoursBeat: null }),
      ).map((s) => s.key),
    ).toEqual(["played", "busiest", "platform", "genre"]);
  });
});
