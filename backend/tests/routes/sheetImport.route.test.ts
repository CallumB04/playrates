import { describe, expect, it } from "vitest";
import request from "supertest";
import { authHeader, buildTestApp, USER_A } from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildGame,
  buildGameLog,
  buildPlatform,
  buildPlatformSystem,
  buildProfile,
} from "../helpers/fixtures.js";

const MATCH = "/api/v1/me/import/sheet/match";
const IMPORT = "/api/v1/me/import/sheet";

/** Hades on Steam and the Switch, Celeste on anything, an adult game, and
 *  devuser with nothing logged. */
const seed = (overrides: object = {}) => {
  const base = baseSeed();
  return {
    ...base,
    games: [
      buildGame({
        id: 1,
        slug: "hades",
        title: "Hades",
        release_date: "2020-09-17",
      }),
      buildGame({ id: 2, slug: "celeste", title: "Celeste" }),
      buildGame({
        id: 3,
        slug: "velvet",
        title: "Velvet Nights",
        has_sexual_content: true,
      }),
    ],
    gameSystems: [
      { game_id: 1, system_slug: "steam" },
      { game_id: 1, system_slug: "nintendo-switch" },
    ],
    platforms: [
      buildPlatform(),
      buildPlatform({
        slug: "nintendo-switch",
        display_name: "Nintendo Switch",
      }),
    ],
    platformSystems: [
      buildPlatformSystem(),
      buildPlatformSystem({
        slug: "nintendo-switch",
        display_name: "Nintendo Switch",
        platform_slug: "nintendo-switch",
      }),
      buildPlatformSystem({
        slug: "playstation5",
        display_name: "PlayStation 5",
        platform_slug: "playstation",
      }),
    ],
    gameLogs: [],
    ...overrides,
  };
};

const post = (app: Parameters<typeof request>[0], url: string, body: object) =>
  request(app).post(url).set("Authorization", authHeader(USER_A)).send(body);

describe("matching a spreadsheet's names", () => {
  it("finds each name's game, sure only of an exact title", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await post(app, MATCH, {
      titles: ["hades", "Celest", "Nothing at all"],
    });
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        game: {
          id: 1,
          title: "Hades",
          coverUrl: expect.anything(),
          releaseDate: "2020-09-17",
        },
        sure: true,
        logged: false,
      },
      expect.objectContaining({
        game: expect.objectContaining({ id: 2 }),
        sure: false,
      }),
      { game: null, sure: false, logged: false },
    ]);
  });

  it("says which games are logged already", async () => {
    const { app } = buildTestApp({
      seed: seed({ gameLogs: [buildGameLog({ game_id: 2 })] }),
    });
    const response = await post(app, MATCH, { titles: ["Celeste"] });
    expect(response.body[0].logged).toBe(true);
  });

  it("keeps adult games out for anyone who hasn't opted in", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await post(app, MATCH, { titles: ["Velvet Nights"] });
    expect(response.body[0].game).toBeNull();
  });

  it("finds them for someone who has", async () => {
    const { app } = buildTestApp({
      seed: seed({
        profiles: [buildProfile({ show_sexual_content: true })],
      }),
    });
    const response = await post(app, MATCH, { titles: ["Velvet Nights"] });
    expect(response.body[0].game.id).toBe(3);
  });

  it("refuses a signed-out visitor, and more than a batch of names", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect(
      (
        await request(app)
          .post(MATCH)
          .send({ titles: ["Hades"] })
      ).status,
    ).toBe(401);
    const many = Array.from({ length: 101 }, (_, i) => `Game ${i}`);
    expect((await post(app, MATCH, { titles: many })).status).toBe(422);
  });
});

describe("importing a spreadsheet", () => {
  it("adds the chosen games with what the sheet said of them", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    const response = await post(app, IMPORT, {
      games: [
        {
          gameId: 1,
          status: "played",
          playedStatus: "finished",
          rating: 9.5,
          hours: 40,
          system: "nintendo-switch",
          startDate: "2024-01-02",
          finishDate: "2024-02-03",
        },
        { gameId: 2, status: "wishlist", rating: 7, hours: 3 },
      ],
    });
    expect(response.body).toEqual({ added: 2, updated: 0, skipped: 0 });
    expect(state.gameLogs.find((l) => l.game_id === 1)).toMatchObject({
      user_id: USER_A,
      status: "played",
      played_status: "finished",
      rating: 9.5,
      hours_played: 40,
      platform_slug: "nintendo-switch",
      system_slug: "nintendo-switch",
      start_date: "2024-01-02",
      finish_date: "2024-02-03",
    });
    // A wishlist game hasn't been played: no rating or hours.
    expect(state.gameLogs.find((l) => l.game_id === 2)).toMatchObject({
      status: "wishlist",
      rating: null,
      hours_played: null,
    });
  });

  it("leaves off a console the game wasn't released on, or that doesn't exist", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    await post(app, IMPORT, {
      games: [
        { gameId: 1, status: "playing", system: "playstation5" },
        { gameId: 2, status: "playing", system: "no-such-console" },
      ],
    });
    for (const id of [1, 2]) {
      expect(
        state.gameLogs.find((l) => l.game_id === id)!.system_slug,
      ).toBeNull();
    }
  });

  it("fills only the blanks on a game logged already", async () => {
    const { app, state } = buildTestApp({
      seed: seed({
        gameLogs: [
          buildGameLog({
            id: 7,
            game_id: 1,
            rating: 8,
            hours_played: null,
            played_status: null,
            start_date: null,
            finish_date: null,
          }),
        ],
      }),
    });
    const response = await post(app, IMPORT, {
      games: [
        {
          gameId: 1,
          status: "backlog",
          playedStatus: "mastered",
          rating: 2,
          hours: 12,
          startDate: "2024-01-01",
        },
      ],
    });
    expect(response.body).toEqual({ added: 0, updated: 1, skipped: 0 });
    expect(state.gameLogs.find((l) => l.id === 7)).toMatchObject({
      status: "played",
      rating: 8,
      hours_played: 12,
      played_status: "mastered",
      start_date: "2024-01-01",
    });
  });

  it("skips a logged game with nothing to fill, and dates that would disagree", async () => {
    const { app, state } = buildTestApp({
      seed: seed({
        gameLogs: [
          buildGameLog({ id: 7, game_id: 1, start_date: "2024-05-01" }),
          buildGameLog({
            id: 8,
            game_id: 2,
            status: "wishlist",
            played_status: null,
            rating: null,
          }),
        ],
      }),
    });
    const response = await post(app, IMPORT, {
      games: [
        { gameId: 1, status: "played", finishDate: "2024-01-01" },
        { gameId: 2, status: "played", rating: 9 },
      ],
    });
    expect(response.body).toEqual({ added: 0, updated: 0, skipped: 2 });
    expect(state.gameLogs.find((l) => l.id === 7)!.finish_date).toBeNull();
    expect(state.gameLogs.find((l) => l.id === 8)!.rating).toBeNull();
  });

  it("passes over a game that's hidden from them or isn't in the catalogue", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    const response = await post(app, IMPORT, {
      games: [
        { gameId: 3, status: "played" },
        { gameId: 99, status: "played" },
        { gameId: 2, status: "backlog" },
      ],
    });
    expect(response.body).toEqual({ added: 1, updated: 0, skipped: 2 });
    expect(state.gameLogs.map((l) => l.game_id)).toEqual([2]);
  });

  it("refuses a rating off the half points, a game twice, and a stranger's fields", async () => {
    const { app } = buildTestApp({ seed: seed() });
    for (const games of [
      [{ gameId: 1, status: "played", rating: 7.3 }],
      [
        { gameId: 1, status: "played" },
        { gameId: 1, status: "backlog" },
      ],
      [{ gameId: 1, status: "played", userId: "someone" }],
      [
        {
          gameId: 1,
          status: "played",
          startDate: "2024-02-01",
          finishDate: "2024-01-01",
        },
      ],
    ]) {
      expect((await post(app, IMPORT, { games })).status).toBe(422);
    }
  });

  it("refuses a signed-out visitor", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .post(IMPORT)
      .send({ games: [{ gameId: 1, status: "played" }] });
    expect(response.status).toBe(401);
  });
});
