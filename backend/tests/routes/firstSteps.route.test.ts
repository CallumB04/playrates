import { describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { authHeader, buildTestApp, USER_A } from "../helpers/buildTestApp.js";
import { baseSeed } from "../helpers/fixtures.js";
import { PUSHED } from "../../src/modules/push/push.messages.js";
import { EMAIL_CATEGORY_OF } from "@playrates/shared";

const run = (app: Express) =>
  request(app)
    .get("/api/v1/cron/nudges")
    .set("Authorization", "Bearer test-cron-secret");

const due = {
  user_id: USER_A,
  aim: "backlog",
  told: [] as string[],
  games: 8,
  playing: 0,
  backlog: 8,
  wishlist: 0,
  favourites: 0,
  rate_id: null,
  rate_title: null,
  rate_cover: null,
  wish_id: null,
  wish_title: null,
  wish_cover: null,
  wish_date: null,
  friends: 2,
  lists: 1,
  look: true,
  review_id: null,
  review_title: null,
  review_cover: null,
};

describe("the nudges of someone's first four weeks", () => {
  it("puts one in the bell, and the same one only ever once", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });
    state.firstSteps = [due];
    expect((await run(app)).body).toMatchObject({ firstSteps: 1 });
    const { body } = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));
    expect(body.data[0]).toMatchObject({
      kind: "first_steps",
      step: { about: "spin", games: 8 },
    });
    expect((await run(app)).body).toMatchObject({ firstSteps: 0 });
  });

  it("raises nothing for someone with nothing left to be told", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });
    state.firstSteps = [
      { ...due, playing: 1, wishlist: 1, favourites: 2, told: ["tasks"] },
    ];
    expect((await run(app)).body).toMatchObject({ firstSteps: 0 });
    expect(state.notifications.map((n) => n.kind)).not.toContain("first_steps");
  });

  it("is never pushed to a device or emailed", () => {
    expect(PUSHED).not.toContain("first_steps");
    expect(Object.keys(EMAIL_CATEGORY_OF)).not.toContain("first_steps");
  });
});
