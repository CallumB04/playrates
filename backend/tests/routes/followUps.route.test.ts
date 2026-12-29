import { describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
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

const setup = (log: object = {}, seed: object = {}) =>
  buildTestApp({
    seed: {
      ...baseSeed(),
      gameLogs: [
        buildGameLog({
          user_id: USER_A,
          game_id: 1,
          status: "played",
          played_status: "finished",
          rating: 9.5,
          ...log,
        }),
      ],
      reviews: [],
      ...seed,
    },
  });

const ask = async (app: Express, body: object = {}, as = USER_A) =>
  (
    await request(app)
      .post("/api/v1/me/follow-ups")
      .set("Authorization", authHeader(as))
      .send({ gameId: 1, loved: true, finished: true, ...body })
  ).body;

describe("the offer after saving a log", () => {
  it("offers a game rated 9 or 10 for the favourites, and only once", async () => {
    const { app } = setup();
    expect(await ask(app)).toEqual({ offer: "favourite" });
    // Not the review instead, either: one offer a game.
    expect(await ask(app)).toEqual({ offer: null });
  });

  it("offers a review of one just finished", async () => {
    const { app } = setup({ rating: 7 });
    expect(await ask(app, { loved: false })).toEqual({ offer: "review" });
  });

  it("goes by what was saved, not what the browser says", async () => {
    const { app } = setup({ rating: 7, played_status: null });
    expect(await ask(app)).toEqual({ offer: null });
  });

  it("offers nothing that's already done", async () => {
    const { app } = setup(
      {},
      {
        reviews: [buildReview({ user_id: USER_A, game_id: 1 })],
      },
    );
    expect(await ask(app, { loved: false })).toEqual({ offer: null });
  });

  const backlog = buildGameLog({
    id: 90,
    user_id: USER_A,
    game_id: 2,
    status: "backlog",
    played_status: null,
    rating: null,
  });
  const reviewed = {
    reviews: [buildReview({ user_id: USER_A, game_id: 1 })],
  };

  it("asks what's next once it's reviewed, with something on the backlog", async () => {
    const { app, state } = setup({}, reviewed);
    state.gameLogs.push(backlog);
    expect(await ask(app, { loved: false })).toEqual({ offer: "next" });
  });

  it("puts a friend's review in the bell, once, beside what the page asks", async () => {
    const { app, state } = setup({}, reviewed);
    state.gameLogs.push(backlog);
    state.friendWithReview = { id: USER_B, username: "kestrel", reviewId: 5 };
    expect(await ask(app, { loved: false })).toEqual({ offer: "next" });
    await ask(app, { loved: false });
    const told = state.notifications.filter((n) => n.kind === "friend_review");
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({
      user_id: USER_A,
      actor_id: USER_B,
      data: { gameId: 1, reviewId: 5 },
    });
  });

  it("says nothing of a friend's review of a game that isn't finished", async () => {
    const { app, state } = setup({ played_status: null }, {});
    state.friendWithReview = { id: USER_B, username: "kestrel", reviewId: 5 };
    await ask(app, { loved: false });
    expect(state.notifications.map((n) => n.kind)).not.toContain(
      "friend_review",
    );
  });

  it("tells whoever has waited for a game out today, once", async () => {
    const { app, state } = setup();
    state.gameNews = [
      {
        user_id: USER_A,
        about: "series",
        game_id: 1,
        title: "Hades II",
        cover_url: null,
        finished: "Hades",
      },
    ];
    const run = () =>
      request(app)
        .get("/api/v1/cron/nudges")
        .set("Authorization", "Bearer test-cron-secret");
    expect((await run()).body).toMatchObject({ gameOut: 1 });
    expect((await run()).body).toMatchObject({ gameOut: 0 });
    const { body } = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));
    expect(body.data[0]).toMatchObject({
      kind: "game_out",
      gameTitle: "Hades II",
      finished: "Hades",
    });
  });

  it("doesn't ask for a review twice running when there's something else to say", async () => {
    const { app, state } = setup(
      { rating: 7 },
      { games: [1, 2, 3].map((id) => buildGame({ id })) },
    );
    state.gameLogs.push(
      buildGameLog({
        id: 91,
        user_id: USER_A,
        game_id: 2,
        played_status: "finished",
        rating: 7,
      }),
      { ...backlog, game_id: 3 },
    );
    expect(await ask(app, { loved: false })).toEqual({ offer: "review" });
    expect(await ask(app, { loved: false, gameId: 2 })).toEqual({
      offer: "next",
    });
  });

  it("leaves a full set of favourites alone", async () => {
    const { app, state } = setup();
    for (let i = 0; i < 6; i++)
      state.favouriteGames.push({
        user_id: USER_A,
        game_id: 100 + i,
        position: i,
      });
    expect(await ask(app, { finished: false })).toEqual({ offer: null });
  });

  it("never suggests an adult game as a favourite", async () => {
    const { app } = setup(
      {},
      { games: [buildGame({ id: 1, has_sexual_content: true })] },
    );
    expect(await ask(app, { finished: false })).toEqual({ offer: null });
  });

  it("says nothing about a game someone else logged", async () => {
    const { app, state } = setup();
    expect(await ask(app, {}, USER_B)).toEqual({ offer: null });
    expect(state.followUps).toEqual([]);
  });

  it("is for members", async () => {
    const { app } = setup();
    const res = await request(app)
      .post("/api/v1/me/follow-ups")
      .send({ gameId: 1, loved: true, finished: true });
    expect(res.status).toBe(401);
  });

  it("is in its member's export, and nobody else's", async () => {
    const { app } = setup();
    await ask(app);
    const exported = async (as: string) =>
      (
        await request(app)
          .get("/api/v1/profiles/me/export")
          .set("Authorization", authHeader(as))
      ).body.followUps;
    expect(await exported(USER_A)).toHaveLength(1);
    expect(await exported(USER_B)).toEqual([]);
  });
});

describe("who else loves a game, on the second day", () => {
  const run = (app: Express) =>
    request(app)
      .get("/api/v1/cron/nudges")
      .set("Authorization", "Bearer test-cron-secret");

  it("is said once, ever, even after the notification is cleared out", async () => {
    const { app, state } = setup();
    state.lovedTooReady = [
      {
        user_id: USER_A,
        game_id: 1,
        title: "Celeste",
        cover_url: null,
        people: 3,
      },
    ];
    expect((await run(app)).body).toMatchObject({ lovedToo: 1 });
    const { body } = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));
    expect(body.data[0]).toMatchObject({
      kind: "loved_too",
      gameId: 1,
      gameTitle: "Celeste",
      people: 3,
    });

    state.notifications.length = 0;
    expect((await run(app)).body).toMatchObject({ lovedToo: 0 });
    expect(state.notifications).toEqual([]);
  });
});
