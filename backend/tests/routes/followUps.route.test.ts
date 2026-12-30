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
      .send({ gameId: 1, loved: true, done: true, ...body })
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

  it("asks what's next only when nothing else is being played", async () => {
    const { app, state } = setup({}, reviewed);
    state.gameLogs.push(backlog, {
      ...backlog,
      id: 92,
      game_id: 3,
      status: "playing",
    });
    expect(await ask(app, { loved: false })).toEqual({ offer: null });
  });

  it.each(["mastered", "shelved", "retired"])(
    "asks about one marked %s too",
    async (played_status) => {
      const { app } = setup({ rating: 7, played_status });
      expect(await ask(app, { loved: false })).toEqual({ offer: "review" });
    },
  );

  const kestrel = { id: USER_B, username: "kestrel", reviewId: 5 };

  it("points to a friend's review, once theirs is written", async () => {
    const { app, state } = setup({}, reviewed);
    state.gameLogs.push(backlog);
    state.friendWithReview = kestrel;
    expect(await ask(app, { loved: false })).toEqual({
      offer: "friend",
      friend: { username: "kestrel", reviewId: 5 },
    });
    expect(state.notifications).toEqual([]);
  });

  it("asks for theirs before pointing to a friend's", async () => {
    const { app, state } = setup({ rating: 7 });
    state.friendWithReview = kestrel;
    expect(await ask(app, { loved: false })).toEqual({ offer: "review" });
  });

  it("says nothing of a friend's review of a game that's only been played", async () => {
    const { app, state } = setup({ rating: 7, played_status: null });
    state.friendWithReview = kestrel;
    expect(await ask(app, { loved: false })).toEqual({ offer: null });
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
    expect(await ask(app, { done: false })).toEqual({ offer: null });
  });

  it("never suggests an adult game as a favourite", async () => {
    const { app } = setup(
      {},
      { games: [buildGame({ id: 1, has_sexual_content: true })] },
    );
    expect(await ask(app, { done: false })).toEqual({ offer: null });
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
      .send({ gameId: 1, loved: true, done: true });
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
