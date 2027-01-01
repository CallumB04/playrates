import { describe, expect, it } from "vitest";
import request from "supertest";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildGame,
  buildGameLog,
  buildReview,
} from "../helpers/fixtures.js";

/** Game 1 is on Steam and two consoles; game 2 lists none at all. */
const seed = () => ({
  ...baseSeed(),
  games: [
    buildGame(),
    buildGame({ id: 2, slug: "unlisted", title: "Unlisted" }),
  ],
  gameSystems: [
    { game_id: 1, system_slug: "steam" },
    { game_id: 1, system_slug: "playstation5" },
    { game_id: 1, system_slug: "switch" },
  ],
});

const as = (user: string) => ({ Authorization: authHeader(user) });

const post = (
  app: Parameters<typeof request>[0],
  body: object,
  user = USER_A,
) => request(app).post("/api/v1/me/logs").set(as(user)).send(body);

describe("hype on a backlog log", () => {
  it("saves it, and lets it go as the game leaves the backlog", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const created = await post(app, { gameId: 1, status: "backlog", hype: 4 });
    expect(created.status).toBe(201);
    expect(created.body.hype).toBe(4);

    const moved = await request(app)
      .patch(`/api/v1/me/logs/${created.body.id}`)
      .set(as(USER_A))
      .send({ status: "playing" });
    expect(moved.status).toBe(200);
    expect(moved.body.hype).toBeNull();
    expect(state.gameLogs[0]!.hype).toBeNull();
  });

  it("keeps it through an edit that doesn't mention it", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const created = await post(app, { gameId: 1, status: "backlog", hype: 3 });

    const edited = await request(app)
      .patch(`/api/v1/me/logs/${created.body.id}`)
      .set(as(USER_A))
      .send({ hoursToBeat: 30 });
    expect(edited.body.hype).toBe(3);
  });

  it("refuses anything but one to five whole flames", async () => {
    const { app } = buildTestApp({ seed: seed() });
    for (const hype of [0, 6, 2.5]) {
      const response = await post(app, { gameId: 1, status: "backlog", hype });
      expect(response.status).toBe(422);
      expect(response.body.error.details).toHaveProperty("hype");
    }
  });
});
describe("an advanced rating", () => {
  const all = { gameplay: 9, story: 8, art: 7, soundtrack: 6, characters: 8 };

  it("keeps all five scores, and the rating as sent beside them", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const created = await post(app, {
      gameId: 1,
      status: "played",
      rating: 9,
      ratingBreakdown: all,
    });

    expect(created.status).toBe(201);
    expect(created.body.rating).toBe(9);
    expect(created.body.ratingBreakdown).toEqual(all);
    expect(state.gameLogs[0]!.rating_breakdown).toEqual(all);
  });

  it("makes their average the rating when no rating is sent", async () => {
    const { app } = buildTestApp({ seed: seed() });
    // (9 + 8 + 7 + 6 + 8) / 5 = 7.6, so 7.5.
    const created = await post(app, {
      gameId: 1,
      status: "played",
      ratingBreakdown: all,
    });
    expect(created.body.rating).toBe(7.5);
  });

  it("stays through other edits and a new rating, and goes when cleared", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const created = await post(app, {
      gameId: 1,
      status: "played",
      ratingBreakdown: all,
    });
    const patch = (body: object) =>
      request(app)
        .patch(`/api/v1/me/logs/${created.body.id}`)
        .set(as(USER_A))
        .send(body);

    expect((await patch({ hoursPlayed: 12 })).body.ratingBreakdown).toEqual(
      all,
    );
    const rated = await patch({ rating: 6 });
    expect(rated.body.rating).toBe(6);
    expect(rated.body.ratingBreakdown).toEqual(all);
    const cleared = await patch({ ratingBreakdown: null });
    expect(cleared.body.ratingBreakdown).toBeNull();
    expect(cleared.body.rating).toBe(6);
  });

  it("refuses some categories left out, one it doesn't know, or a score off the scale", async () => {
    const { app } = buildTestApp({ seed: seed() });
    for (const ratingBreakdown of [
      {},
      { gameplay: 9, story: 8 },
      { ...all, graphics: 8 },
      { ...all, gameplay: 11 },
      { ...all, gameplay: 0 },
      { ...all, story: 7.5 },
    ]) {
      const response = await post(app, {
        gameId: 1,
        status: "played",
        ratingBreakdown,
      });
      expect(response.status, JSON.stringify(ratingBreakdown)).toBe(422);
    }
  });
});

describe("a log per platform", () => {
  it("logs a game a second time on another console", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const first = await post(app, {
      gameId: 1,
      status: "played",
      system: "steam",
    });
    const second = await post(app, {
      gameId: 1,
      status: "playing",
      system: "switch",
    });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.id).not.toBe(first.body.id);
    expect(state.gameLogs).toHaveLength(2);
  });

  it("refuses a console that is already logged, with a code to show by it", async () => {
    const { app } = buildTestApp({
      seed: { ...seed(), gameLogs: [buildGameLog({ system_slug: "steam" })] },
    });

    const response = await post(app, {
      gameId: 1,
      status: "played",
      system: "steam",
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("platform_taken");
  });

  /* Two logs without a console could never be told apart. */
  it("allows one log without a console, not two", async () => {
    const { app } = buildTestApp({
      seed: { ...seed(), gameLogs: [buildGameLog({ system_slug: null })] },
    });

    const response = await post(app, { gameId: 1, status: "backlog" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("platform_taken");
  });

  it("refuses a console the game isn't on", async () => {
    const { app } = buildTestApp({ seed: seed() });

    const response = await post(app, {
      gameId: 1,
      status: "played",
      system: "xboxseriesx",
    });

    expect(response.status).toBe(422);
  });

  it("takes Game Pass for a game that is on PC", async () => {
    const { app } = buildTestApp({ seed: seed() });

    const response = await post(app, {
      gameId: 1,
      status: "played",
      system: "pc-game-pass",
    });

    expect(response.status).toBe(201);
  });

  it("takes any console for a game that lists none", async () => {
    const { app } = buildTestApp({ seed: seed() });

    const response = await post(app, {
      gameId: 2,
      status: "played",
      system: "xboxseriesx",
    });

    expect(response.status).toBe(201);
  });

  /* The catalogue can drop a console after a log names it. */
  it("still saves a log whose console the catalogue no longer lists", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [buildGameLog({ id: 1, system_slug: "xboxone" })],
      },
    });

    const response = await request(app)
      .put("/api/v1/me/logs/1")
      .set(as(USER_A))
      .send({ status: "played", rating: 7, system: "xboxone" });

    expect(response.status).toBe(200);
    expect(response.body.rating).toBe(7);
  });

  it("refuses to move a log onto a console already logged", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [
          buildGameLog({ id: 1, system_slug: "steam" }),
          buildGameLog({ id: 2, system_slug: "switch" }),
        ],
      },
    });

    const response = await request(app)
      .put("/api/v1/me/logs/2")
      .set(as(USER_A))
      .send({ status: "played", system: "steam" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("platform_taken");
  });

  it("deletes one console's log and its review, and leaves the other", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [
          buildGameLog({ id: 1, system_slug: "steam" }),
          buildGameLog({ id: 2, system_slug: "switch" }),
        ],
        reviews: [
          buildReview({ id: 1, log_id: 1 }),
          buildReview({ id: 2, log_id: 2 }),
        ],
      },
    });

    const response = await request(app)
      .delete("/api/v1/me/logs/2")
      .set(as(USER_A));

    expect(response.status).toBe(204);
    expect(state.gameLogs.map((l) => l.id)).toEqual([1]);
    expect(state.reviews.map((r) => r.id)).toEqual([1]);
  });

  it("treats someone else's log as one that doesn't exist", async () => {
    const { app } = buildTestApp({
      seed: { ...seed(), gameLogs: [buildGameLog({ id: 1, user_id: USER_B })] },
    });

    const edit = await request(app)
      .put("/api/v1/me/logs/1")
      .set(as(USER_A))
      .send({ status: "played" });
    const review = await request(app)
      .put("/api/v1/me/logs/1/review")
      .set(as(USER_A))
      .send({ body: "Not mine to review." });

    expect(edit.status).toBe(404);
    expect(review.status).toBe(404);
  });
});

describe("a review per platform", () => {
  it("keeps a review on each console's log", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [
          buildGameLog({ id: 1, system_slug: "steam", rating: 9 }),
          buildGameLog({ id: 2, system_slug: "switch", rating: 6 }),
        ],
      },
    });

    for (const [logId, body] of [
      [1, "Smooth at 120fps."],
      [2, "The port struggles in the city."],
    ] as const) {
      const response = await request(app)
        .put(`/api/v1/me/logs/${logId}/review`)
        .set(as(USER_A))
        .send({ body });
      expect(response.status).toBe(201);
      expect(response.body.logId).toBe(logId);
    }

    const listed = await request(app).get("/api/v1/games/1/reviews");
    const reviews = listed.body.data as {
      system: string;
      rating: number;
    }[];
    expect(reviews.map((r) => [r.system, r.rating]).sort()).toEqual([
      ["steam", 9],
      ["switch", 6],
    ]);
  });
});

describe("a formatted review", () => {
  const doc = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Great ending. ", marks: [{ type: "bold" }] },
          { type: "text", text: "Ellie lives", marks: [{ type: "spoiler" }] },
        ],
      },
    ],
  };
  const app = () =>
    buildTestApp({ seed: { ...seed(), gameLogs: [buildGameLog({ id: 1 })] } })
      .app;

  it("keeps the formatting and writes a plain body with the spoiler hidden", async () => {
    const server = app();
    const saved = await request(server)
      .put("/api/v1/me/logs/1/review")
      .set(as(USER_A))
      // A body that disagrees with the document loses to it.
      .send({ body: "Ellie lives", richBody: doc });

    expect(saved.status).toBe(201);
    expect(saved.body.body).toBe("Great ending. [spoiler]");
    expect(saved.body.richBody).toEqual(doc);

    const listed = await request(server).get("/api/v1/games/1/reviews");
    expect(listed.body.data[0].body).toBe("Great ending. [spoiler]");
    expect(listed.body.data[0].richBody).toEqual(doc);
  });

  it("drops the formatting when an older tab saves plain text over it", async () => {
    const server = app();
    await request(server)
      .put("/api/v1/me/logs/1/review")
      .set(as(USER_A))
      .send({ body: "x", richBody: doc });
    const plain = await request(server)
      .put("/api/v1/me/logs/1/review")
      .set(as(USER_A))
      .send({ body: "Rewritten in an old tab." });

    expect(plain.status).toBe(200);
    expect(plain.body.body).toBe("Rewritten in an old tab.");
    expect(plain.body.richBody).toBeNull();
  });

  it("refuses a picture in a review", async () => {
    const response = await request(app())
      .put("/api/v1/me/logs/1/review")
      .set(as(USER_A))
      .send({
        body: "x",
        richBody: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Look" }] },
            {
              type: "image",
              attrs: { src: "https://cdn.example/a.webp", alt: "A shot" },
            },
          ],
        },
      });

    expect(response.status).toBe(422);
  });
});

describe("my logs of a game", () => {
  it("bundles every console's log with its review and the totals", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [
          buildGameLog({
            id: 1,
            system_slug: "steam",
            rating: 9,
            hours_played: 40,
            hours_to_beat: 30,
          }),
          buildGameLog({
            id: 2,
            system_slug: "switch",
            status: "playing",
            played_status: null,
            rating: 7,
            hours_played: 10,
            hours_to_beat: null,
          }),
        ],
        reviews: [buildReview({ id: 1, log_id: 1 })],
      },
    });

    const response = await request(app)
      .get("/api/v1/me/logs?gameId=1")
      .set(as(USER_A));

    expect(response.status).toBe(200);
    expect(response.body.logs.map((l: { id: number }) => l.id)).toEqual([1, 2]);
    expect(response.body.logs[0].review.id).toBe(1);
    expect(response.body.logs[1].review).toBeNull();
    expect(response.body.rollup).toMatchObject({
      logCount: 2,
      status: "playing",
      rating: 8,
      hoursPlayed: 50,
      quickestBeat: { hours: 30, logId: 1, system: "steam" },
    });
  });

  it("is an empty bundle, not a 404, for a game not logged", async () => {
    const { app } = buildTestApp({ seed: seed() });

    const response = await request(app)
      .get("/api/v1/me/logs?gameId=1")
      .set(as(USER_A));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ gameId: 1, logs: [], rollup: null });
  });

  it("hides someone's private review from everyone else", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [buildGameLog({ id: 1 })],
        reviews: [buildReview({ id: 1, log_id: 1, is_public: false })],
      },
    });

    const theirs = await request(app)
      .get("/api/v1/users/devuser/logs?gameId=1")
      .set(as(USER_B));
    const mine = await request(app)
      .get("/api/v1/users/devuser/logs?gameId=1")
      .set(as(USER_A));

    expect(theirs.body.logs[0].review).toBeNull();
    expect(mine.body.logs[0].review.id).toBe(1);
  });
});

describe("shelves of games", () => {
  const shelfSeed = () => ({
    ...seed(),
    games: [buildGame(), buildGame({ id: 2, slug: "second", title: "Second" })],
    gameLogs: [
      buildGameLog({ id: 1, game_id: 1, system_slug: "steam", rating: 9 }),
      buildGameLog({
        id: 2,
        game_id: 1,
        system_slug: "switch",
        status: "backlog",
        played_status: null,
        rating: 5,
      }),
      buildGameLog({ id: 3, game_id: 2, system_slug: "steam", rating: 8 }),
    ],
  });

  it("lists each game once, with all its logs", async () => {
    const { app } = buildTestApp({ seed: shelfSeed() });

    const response = await request(app).get("/api/v1/me/shelf").set(as(USER_A));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    const first = response.body.data.find(
      (e: { gameId: number }) => e.gameId === 1,
    );
    expect(first.logs).toHaveLength(2);
    expect(first.rollup.systems).toEqual(["steam", "switch"]);
  });

  it("puts a game on every shelf one of its logs is on", async () => {
    const { app } = buildTestApp({ seed: shelfSeed() });

    const played = await request(app)
      .get("/api/v1/users/devuser/shelf?status=played")
      .set(as(USER_B));
    const backlog = await request(app)
      .get("/api/v1/users/devuser/shelf?status=backlog")
      .set(as(USER_B));

    expect(
      played.body.data.map((e: { gameId: number }) => e.gameId).sort(),
    ).toEqual([1, 2]);
    expect(backlog.body.data.map((e: { gameId: number }) => e.gameId)).toEqual([
      1,
    ]);
  });

  it("sorts by the mean of a game's ratings", async () => {
    const { app } = buildTestApp({ seed: shelfSeed() });

    const response = await request(app)
      .get("/api/v1/me/shelf?sort=rating&direction=desc")
      .set(as(USER_A));

    // game 2 is an 8; game 1 averages 9 and 5 to a 7
    expect(response.body.data.map((e: { gameId: number }) => e.gameId)).toEqual(
      [2, 1],
    );
  });

  /* Game 1 is 10h on Steam and 30h on Switch, beaten in 25h on Switch;
     game 2 is 35h, beaten in 20h. Summed, 1 is the longer played; at its
     quickest, 2 is the shorter to beat. */
  const timedSeed = () => {
    const base = shelfSeed();
    const hours: Record<number, [number, number | null]> = {
      1: [10, null],
      2: [30, 25],
      3: [35, 20],
    };
    return {
      ...base,
      gameLogs: base.gameLogs.map((l) => ({
        ...l,
        hours_played: hours[l.id]![0],
        hours_to_beat: hours[l.id]![1],
      })),
    };
  };

  const shelfOrder = async (query: string) => {
    const { app } = buildTestApp({ seed: timedSeed() });
    const response = await request(app)
      .get(`/api/v1/me/shelf?${query}`)
      .set(as(USER_A));
    expect(response.status).toBe(200);
    return response.body.data.map((e: { gameId: number }) => e.gameId);
  };

  it("sorts by hours played across every console", async () => {
    expect(await shelfOrder("sort=hoursPlayed&direction=desc")).toEqual([1, 2]);
  });

  /* Game 1's Switch log is the newest row, but its Steam log is the oldest:
     the game was added first, so it is not the most recently added. */
  it("sorts by when a game's first log was made", async () => {
    const created: Record<number, string> = {
      1: "2026-01-01T00:00:00.000Z",
      2: "2026-09-01T00:00:00.000Z",
      3: "2026-05-01T00:00:00.000Z",
    };
    const base = shelfSeed();
    const { app } = buildTestApp({
      seed: {
        ...base,
        gameLogs: base.gameLogs.map((l) => ({
          ...l,
          created_at: created[l.id]!,
        })),
      },
    });
    const response = await request(app)
      .get("/api/v1/me/shelf?sort=added&direction=desc")
      .set(as(USER_A));
    expect(response.body.data.map((e: { gameId: number }) => e.gameId)).toEqual(
      [2, 1],
    );
  });

  it("sorts by the quickest time to beat", async () => {
    expect(await shelfOrder("sort=hoursToBeat&direction=asc")).toEqual([2, 1]);
  });

  /* IGDB's players' time, not the member's own: a backlog has nothing
     beaten, and this is where "what's short" is asked. */
  it("sorts a backlog by the main story time, or the one with extras, a game with neither last", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        games: [
          buildGame({
            id: 1,
            time_to_beat_hastily: 36_000,
            time_to_beat_normally: 39_600,
          }),
          buildGame({
            id: 2,
            slug: "second",
            time_to_beat_hastily: 7_200,
            time_to_beat_normally: 180_000,
          }),
          buildGame({ id: 3, slug: "third", time_to_beat_normally: 18_000 }),
          buildGame({ id: 4, slug: "fourth" }),
        ],
        gameLogs: [1, 2, 3, 4].map((id) =>
          buildGameLog({
            id,
            game_id: id,
            status: "backlog",
            played_status: null,
            hours_to_beat: null,
          }),
        ),
      },
    });
    const order = async (direction: string) => {
      const response = await request(app)
        .get(
          `/api/v1/me/shelf?status=backlog&sort=gameTimeToBeat&direction=${direction}`,
        )
        .set(as(USER_A));
      expect(response.status).toBe(200);
      return response.body.data;
    };

    const shortest = await order("asc");
    expect(shortest.map((e: { gameId: number }) => e.gameId)).toEqual([
      2, 3, 1, 4,
    ]);
    expect(shortest[0].game.timeToBeat).toMatchObject({ hastily: 2 });
    expect(
      (await order("desc")).map((e: { gameId: number }) => e.gameId),
    ).toEqual([1, 3, 2, 4]);
  });

  it("sorts the played shelf by how each game ended, best first", async () => {
    const endings: Record<number, string | null> = {
      1: "retired",
      2: null,
      3: "shelved",
    };
    const base = shelfSeed();
    const { app } = buildTestApp({
      seed: {
        ...base,
        gameLogs: base.gameLogs.map((l) => ({
          ...l,
          played_status: endings[l.id]!,
        })),
      },
    });
    const order = async (direction: string) =>
      (
        await request(app)
          .get(
            `/api/v1/me/shelf?status=played&sort=ending&direction=${direction}`,
          )
          .set(as(USER_A))
      ).body.data.map((e: { gameId: number }) => e.gameId);

    expect(await order("desc")).toEqual([2, 1]);
    expect(await order("asc")).toEqual([1, 2]);
  });

  it("sorts the backlog shelf by hype, each game by its most hyped log", async () => {
    const base = shelfSeed();
    const { app } = buildTestApp({
      seed: {
        ...base,
        gameLogs: [
          ...base.gameLogs.map((l) => (l.id === 2 ? { ...l, hype: 2 } : l)),
          buildGameLog({
            id: 4,
            game_id: 2,
            system_slug: "switch",
            status: "backlog",
            played_status: null,
            hype: 5,
          }),
        ],
      },
    });
    const order = async (direction: string) =>
      (
        await request(app)
          .get(
            `/api/v1/me/shelf?status=backlog&sort=hype&direction=${direction}`,
          )
          .set(as(USER_A))
      ).body.data.map((e: { gameId: number; rollup: { hype: number } }) => [
        e.gameId,
        e.rollup.hype,
      ]);

    expect(await order("desc")).toEqual([
      [2, 5],
      [1, 2],
    ]);
    expect(await order("asc")).toEqual([
      [1, 2],
      [2, 5],
    ]);
  });

  /* The tab counts and the shelf's pages have to agree. */
  it("counts games per shelf the way the shelves list them", async () => {
    const { app } = buildTestApp({ seed: shelfSeed() });

    const stats = await request(app).get("/api/v1/users/devuser/stats");
    const played = await request(app).get(
      "/api/v1/users/devuser/shelf?status=played",
    );

    expect(stats.body).toMatchObject({
      logCount: 3,
      gameCount: 2,
      byStatus: { played: 2, backlog: 1 },
      averageRating: 7.5,
      ratingCount: 2,
    });
    expect(played.body.meta.total).toBe(stats.body.byStatus.played);
  });

  it("groups the 'have I logged this' list by game", async () => {
    const { app } = buildTestApp({ seed: shelfSeed() });

    const response = await request(app)
      .get("/api/v1/me/game-logs/ids")
      .set(as(USER_A));

    const first = response.body.data.find(
      (s: { gameId: number }) => s.gameId === 1,
    );
    expect(response.body.data).toHaveLength(2);
    expect(first).toMatchObject({ status: "played", rating: 7 });
    expect(first.logs.map((l: { system: string }) => l.system)).toEqual([
      "steam",
      "switch",
    ]);
  });
});

/* Tabs left open across the deploy still address logs by game. */
describe("game-addressed routes, with a log per platform", () => {
  const twoLogs = () => ({
    ...seed(),
    gameLogs: [
      buildGameLog({
        id: 1,
        system_slug: "steam",
        status: "backlog",
        played_status: null,
      }),
      buildGameLog({
        id: 2,
        system_slug: "switch",
        status: "playing",
        played_status: null,
      }),
    ],
  });

  it("reads the log that speaks for the game", async () => {
    const { app } = buildTestApp({ seed: twoLogs() });

    const response = await request(app)
      .get("/api/v1/me/game-logs/1")
      .set(as(USER_A));

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(2);
  });

  it("edits the log whose console the write names", async () => {
    const { app, state } = buildTestApp({ seed: twoLogs() });

    const response = await request(app)
      .put("/api/v1/me/game-logs/1")
      .set(as(USER_A))
      .send({ status: "played", system: "steam", rating: 6 });

    expect(response.status).toBe(200);
    expect(state.gameLogs.find((l) => l.id === 1)?.rating).toBe(6);
    expect(state.gameLogs.find((l) => l.id === 2)?.status).toBe("playing");
  });

  /* Guessing would overwrite the other console's log. */
  it("won't guess which log a write means", async () => {
    const { app, state } = buildTestApp({ seed: twoLogs() });

    const write = await request(app)
      .put("/api/v1/me/game-logs/1")
      .set(as(USER_A))
      .send({ status: "played" });
    const remove = await request(app)
      .delete("/api/v1/me/game-logs/1")
      .set(as(USER_A));

    expect(write.status).toBe(409);
    expect(write.body.error.code).toBe("several_logs");
    expect(remove.status).toBe(409);
    expect(state.gameLogs).toHaveLength(2);
  });
});

describe("an adult game on someone's shelf", () => {
  const adultSeed = (optedIn = false) => {
    const base = seed();
    return {
      ...base,
      games: [
        buildGame(),
        buildGame({ id: 2, title: "Adult game", has_sexual_content: true }),
      ],
      profiles: base.profiles.map((p) =>
        p.id === USER_B ? { ...p, show_sexual_content: optedIn } : p,
      ),
      gameLogs: [
        buildGameLog({ id: 1, game_id: 1, status: "wishlist" }),
        buildGameLog({ id: 2, game_id: 2, status: "wishlist" }),
      ],
      wishlistRanks: [1, 2].map((id) => ({
        user_id: USER_A,
        game_id: id,
        position: id,
      })),
    };
  };
  const shelf = (app: Parameters<typeof request>[0], path: string) =>
    request(app).get(`/api/v1/users/devuser/${path}`).set(as(USER_B));

  it("keeps its place, and the count, with nothing of the game", async () => {
    const { app } = buildTestApp({ seed: adultSeed() });

    for (const path of ["shelf?status=wishlist", "wishlist"]) {
      const response = await shelf(app, path);
      expect(response.body.total ?? response.body.meta.total).toBe(2);
      const hidden = response.body.data.find(
        (e: { gameId: number }) => e.gameId === 2,
      );
      expect(hidden).toMatchObject({ hidden: true, game: null });
      expect(JSON.stringify(response.body)).not.toContain("Adult game");
    }
    const logs = await shelf(app, "game-logs?status=wishlist");
    expect(JSON.stringify(logs.body)).not.toContain("Adult game");
    expect(logs.body.data).toHaveLength(2);
  });

  it("is hidden signed out too", async () => {
    const { app } = buildTestApp({ seed: adultSeed() });
    const response = await request(app).get(
      "/api/v1/users/devuser/shelf?status=wishlist",
    );
    expect(JSON.stringify(response.body)).not.toContain("Adult game");
  });

  it("is shown whole to someone who chose to see them", async () => {
    const { app } = buildTestApp({ seed: adultSeed(true) });
    for (const path of [
      "shelf?status=wishlist",
      "wishlist",
      "game-logs?status=wishlist",
    ]) {
      expect(JSON.stringify((await shelf(app, path)).body)).toContain(
        "Adult game",
      );
    }
  });
});
