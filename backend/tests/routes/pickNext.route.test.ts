import { describe, expect, it } from "vitest";
import request from "supertest";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed, buildGame, buildGameLog } from "../helpers/fixtures.js";

const POOL = "/api/v1/me/pick";
const AT = "2026-10-01T00:00:00.000Z";

const list = (id: number, user_id: string, name: string) => ({
  id,
  user_id,
  name,
  description: "",
  visibility: "private" as const,
  colour: null,
  ranked: false,
  kind: "list" as const,
  cover_game_ids: [],
  created_at: AT,
  updated_at: AT,
});

const item = (list_id: number, game_id: number, position: number) => ({
  list_id,
  game_id,
  position,
  added_at: AT,
});

/**
 * devuser's backlog: Hades on two consoles (hype 2 and 5), Celeste with no
 * hype, and an adult game. Outer Wilds is being played. A private list of
 * replays holds Celeste, Outer Wilds and Portal; frienduser has a list too.
 */
const seed = () => ({
  ...baseSeed(),
  games: [
    buildGame({ id: 1, slug: "hades", title: "Hades" }),
    buildGame({ id: 2, slug: "celeste", title: "Celeste" }),
    buildGame({ id: 3, slug: "outer-wilds", title: "Outer Wilds" }),
    buildGame({ id: 4, slug: "portal", title: "Portal" }),
    buildGame({
      id: 5,
      slug: "velvet",
      title: "Velvet Nights",
      has_sexual_content: true,
    }),
  ],
  gameLogs: [
    buildGameLog({ id: 1, game_id: 1, status: "backlog", hype: 2 }),
    buildGameLog({
      id: 2,
      game_id: 1,
      status: "backlog",
      hype: 5,
      system_slug: "nintendo-switch",
    }),
    buildGameLog({ id: 3, game_id: 2, status: "backlog" }),
    buildGameLog({ id: 4, game_id: 3, status: "playing" }),
    buildGameLog({ id: 5, game_id: 5, status: "backlog", hype: 4 }),
    buildGameLog({ id: 6, game_id: 4, status: "played" }),
    buildGameLog({
      id: 7,
      user_id: USER_B,
      game_id: 4,
      status: "backlog",
      hype: 5,
    }),
  ],
  gameLists: [list(1, USER_A, "Replays"), list(2, USER_B, "Theirs")],
  gameListItems: [item(1, 2, 1), item(1, 3, 2), item(1, 4, 3), item(2, 1, 1)],
});

const get = (app: Parameters<typeof request>[0], query = "") =>
  request(app).get(`${POOL}${query}`).set("Authorization", authHeader(USER_A));

const titles = (body: { data: { game: { title: string } }[] }) =>
  body.data.map((c) => c.game.title);

describe("the games to pick what to play next from", () => {
  it("is the backlog by default, each game once with its most hyped log", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await get(app);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      {
        game: expect.objectContaining({ id: 1, slug: "hades", title: "Hades" }),
        hype: 5,
        backlogLogId: 2,
        // Every one of them, so the backlog can be narrowed to a platform.
        backlogLogs: [
          expect.objectContaining({ id: 1, hype: 2 }),
          expect.objectContaining({
            id: 2,
            hype: 5,
            system: expect.any(String),
          }),
        ],
        systems: ["steam"],
        sources: [{ kind: "backlog" }],
      },
      {
        game: expect.objectContaining({ id: 2, title: "Celeste" }),
        hype: null,
        backlogLogId: 3,
        backlogLogs: [expect.objectContaining({ id: 3, hype: null })],
        systems: [],
        sources: [{ kind: "backlog" }],
      },
    ]);
  });

  it("adds the chosen lists, naming each game's sources and leaving out what's being played", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await get(app, "?lists=1");
    expect(titles(response.body)).toEqual(["Hades", "Celeste", "Portal"]);
    expect(response.body.data[1].sources).toEqual([
      { kind: "backlog" },
      { kind: "list", id: 1, name: "Replays" },
    ]);
    expect(response.body.data[2]).toMatchObject({
      hype: null,
      backlogLogId: null,
      sources: [{ kind: "list", id: 1, name: "Replays" }],
    });
  });

  it("says which of the platforms they play on each game is out on", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameSystems: [
          { game_id: 4, system_slug: "nintendo-switch" },
          { game_id: 4, system_slug: "atari-2600" },
        ],
      },
    });
    const { body } = await get(app, "?lists=1");
    expect(body.data[2].game.title).toBe("Portal");
    expect(body.data[2].systems).toEqual(["nintendo-switch"]);
  });

  it("picks from the lists alone when the backlog is left out", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await get(app, "?backlog=false&lists=1");
    expect(titles(response.body)).toEqual(["Celeste", "Portal"]);
    expect(response.body.data[0].backlogLogId).toBeNull();
  });

  it("shows adult games only to someone who opted in", async () => {
    const opted = seed();
    opted.profiles[0] = { ...opted.profiles[0]!, show_sexual_content: true };
    const { app } = buildTestApp({ seed: opted });
    expect(titles((await get(app)).body)).toContain("Velvet Nights");
  });

  it("refuses someone else's list as if it weren't there", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await get(app, "?lists=2");
    expect(response.status).toBe(404);
    expect((await get(app, "?lists=99")).status).toBe(404);
  });

  it("needs a sign-in", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await request(app).get(POOL)).status).toBe(401);
  });
});
