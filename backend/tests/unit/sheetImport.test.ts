import { describe, expect, it } from "vitest";
import {
  blanksFilled,
  fillTarget,
  newLog,
} from "../../src/modules/sheetImport/sheetImport.service.js";
import { buildGameLog } from "../helpers/fixtures.js";

describe("which log a sheet's row fills", () => {
  const steam = buildGameLog({ id: 1, system_slug: "steam" });
  const none = buildGameLog({ id: 2, system_slug: null });
  const ps5 = buildGameLog({ id: 3, system_slug: "playstation5" });

  it("picks the log on the sheet's console, then the one with none", () => {
    expect(fillTarget([steam, none], "steam")).toBe(steam);
    expect(fillTarget([steam, none], "playstation5")).toBe(none);
    expect(fillTarget([steam, none], null)).toBe(none);
  });

  it("falls back to a game's only log, and to none of several", () => {
    expect(fillTarget([ps5], "steam")).toBe(ps5);
    expect(fillTarget([steam, ps5], null)).toBeUndefined();
  });
});

describe("filling a log's blanks", () => {
  it("fills nothing on the backlog or the wishlist", () => {
    const log = buildGameLog({ status: "backlog", rating: null });
    expect(
      blanksFilled(log, { gameId: 1, status: "played", rating: 8 }),
    ).toEqual({});
  });

  it("fills a played status only on a played game", () => {
    const log = buildGameLog({ status: "playing", played_status: null });
    expect(
      blanksFilled(log, {
        gameId: 1,
        status: "played",
        playedStatus: "finished",
      }),
    ).toEqual({});
  });

  it("fills a finish date that agrees with the start", () => {
    const log = buildGameLog({ start_date: "2024-01-01", finish_date: null });
    expect(
      blanksFilled(log, {
        gameId: 1,
        status: "played",
        finishDate: "2024-02-01",
      }),
    ).toEqual({ finish_date: "2024-02-01" });
  });
});

describe("a new log from a row", () => {
  it("leaves off a played status unless the game was played", () => {
    expect(
      newLog({ gameId: 1, status: "playing", playedStatus: "finished" }, null),
    ).toMatchObject({
      status: "playing",
      played_status: null,
      system_slug: null,
    });
  });
});
