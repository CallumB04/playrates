import { describe, expect, it } from "vitest";
import request from "supertest";
import type { GameBackdrop } from "@playrates/shared";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed, buildGame, buildGameLog } from "../helpers/fixtures.js";

const picture = (name: string): GameBackdrop => ({
  url: `https://images.igdb.com/igdb/image/upload/t_1080p/${name}.jpg`,
  thumbUrl: `https://images.igdb.com/igdb/image/upload/t_screenshot_med/${name}.jpg`,
});

const build = () => {
  const base = baseSeed();
  const built = buildTestApp({
    seed: {
      ...base,
      games: [
        buildGame({
          id: 1,
          title: "Hades",
          backdrops: [picture("h1"), picture("h2")],
        }),
        buildGame({ id: 2, title: "Celeste", backdrops: [picture("c1")] }),
        buildGame({
          id: 3,
          title: "Portal",
          banner_url: picture("p1").url,
        }),
        buildGame({
          id: 4,
          title: "Not for thirteen",
          has_sexual_content: true,
          backdrops: [picture("x1")],
        }),
      ],
      gameLogs: [
        buildGameLog({ user_id: USER_A, game_id: 1 }),
        buildGameLog({ user_id: USER_A, game_id: 2 }),
        buildGameLog({ user_id: USER_A, game_id: 4 }),
      ],
    },
  });
  built.state.onboardingGames.push(
    { list: "played", gameId: 3, kind: "popular" },
    { list: "wishlist", genre: "puzzle", gameId: 3, kind: "popular" },
    { list: "wishlist", genre: "horror", gameId: 1, kind: "lesser" },
  );
  return built;
};
type App = ReturnType<typeof build>["app"];

const mine = (app: App, as = USER_A) =>
  request(app)
    .get("/api/v1/me/onboarding")
    .set("Authorization", authHeader(as));
const save = (app: App, body: object, as = USER_A) =>
  request(app)
    .patch("/api/v1/me/onboarding")
    .set("Authorization", authHeader(as))
    .send(body);
const backgrounds = (app: App) =>
  request(app)
    .get("/api/v1/me/onboarding/backgrounds")
    .set("Authorization", authHeader(USER_A));
const choose = (app: App, body: object) =>
  request(app)
    .put("/api/v1/me/onboarding/background")
    .set("Authorization", authHeader(USER_A))
    .send(body);

describe("where someone is in the welcome", () => {
  it("starts at the question, with nothing answered", async () => {
    expect((await mine(build().app)).body).toEqual({
      aim: null,
      step: "question",
      genres: [],
    });
  });

  it("keeps the answer, the step and the genres, each without the others", async () => {
    const { app } = build();
    await save(app, { aim: "new", step: "genres", device: "phone" });
    await save(app, { genres: ["cosy", "puzzle", "rpg"] });
    await save(app, { step: "wishlist" });
    expect((await mine(app)).body).toEqual({
      aim: "new",
      step: "wishlist",
      genres: ["cosy", "puzzle", "rpg"],
    });
  });

  it("is each member's own", async () => {
    const { app } = build();
    await save(app, { aim: "backlog", step: "backlog" });
    expect((await mine(app, USER_B)).body.aim).toBeNull();
  });

  it("refuses an answer, a step or a field it doesn't know", async () => {
    const { app } = build();
    for (const body of [{ aim: "win" }, { step: "you" }, { user_id: USER_B }])
      expect((await save(app, body)).status).toBe(422);
  });

  it("refuses a signed-out visitor", async () => {
    const { app } = build();
    expect((await request(app).get("/api/v1/me/onboarding")).status).toBe(401);
    expect(
      (await request(app).put("/api/v1/me/onboarding/background")).status,
    ).toBe(401);
  });
});

describe("the games a step offers", () => {
  const games = (app: App, query: string) =>
    request(app).get(`/api/v1/onboarding/games?${query}`);

  it("offers the wishlist's by the genres asked for", async () => {
    const res = await games(build().app, "list=wishlist&genres=puzzle");
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject([{ title: "Portal", kind: "popular" }]);
    expect(res.body.more).toBe(false);
  });

  it("offers everyone the same games to say they've played", async () => {
    const res = await games(build().app, "list=played&genres=horror");
    expect(res.body.data.map((g: { title: string }) => g.title)).toEqual([
      "Portal",
    ]);
  });

  it("refuses a list it doesn't have", async () => {
    expect((await games(build().app, "list=owned")).status).toBe(422);
  });
});

describe("a background to start with", () => {
  it("offers the pictures of their own games first, never an adult one's", async () => {
    const titles = (await backgrounds(build().app)).body.data.map(
      (b: { title: string }) => b.title,
    );
    expect(titles.slice(0, 3).sort()).toEqual(["Celeste", "Hades", "Hades"]);
    expect(titles.at(-1)).toBe("Portal");
    expect(titles).not.toContain("Not for thirteen");
  });

  it("puts one on for free, at level 1", async () => {
    const { app } = build();
    const res = await choose(app, { gameId: 1, url: picture("h1").url });
    expect(res.status).toBe(200);
    expect(res.body.background).toMatchObject({
      url: picture("h1").url,
      gameId: 1,
    });
  });

  it("saves the same one twice without charging for it", async () => {
    const { app } = build();
    await choose(app, { gameId: 1, url: picture("h1").url });
    expect(
      (await choose(app, { gameId: 1, url: picture("h1").url })).status,
    ).toBe(200);
  });

  it("gives only the one away", async () => {
    const { app } = build();
    await choose(app, { gameId: 1, url: picture("h1").url });
    const res = await choose(app, { gameId: 2, url: picture("c1").url });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("insufficient_tokens");
  });

  it("refuses a picture it didn't offer", async () => {
    const { app } = build();
    for (const url of [picture("x1").url, "https://evil.example/a.jpg"])
      expect((await choose(app, { gameId: 4, url })).status).toBe(422);
  });
});
