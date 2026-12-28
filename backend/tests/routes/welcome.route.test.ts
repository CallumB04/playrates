import { describe, expect, it } from "vitest";
import request from "supertest";
import { authHeader, buildTestApp, USER_A } from "../helpers/buildTestApp.js";
import { baseSeed, buildProfile } from "../helpers/fixtures.js";

const ADMIN = "33333333-3333-3333-3333-333333333333";

const build = () => {
  const base = baseSeed();
  return buildTestApp({
    seed: {
      ...base,
      profiles: [
        ...base.profiles,
        buildProfile({ id: ADMIN, username: "admin", is_admin: true }),
      ],
    },
  });
};
type App = ReturnType<typeof build>["app"];

const record = (app: App, body: object) =>
  request(app)
    .post("/api/v1/me/welcome/events")
    .set("Authorization", authHeader(USER_A))
    .send(body);
const admin = (app: App, path = "", as = ADMIN) =>
  request(app)
    .get(`/api/v1/admin/welcome${path}`)
    .set("Authorization", authHeader(as));

const onboarding = (app: App, path = "", as = ADMIN) =>
  request(app)
    .get(`/api/v1/admin/onboarding${path}`)
    .set("Authorization", authHeader(as));

describe("the welcome's steps", () => {
  it("keeps the step and what was pressed, and nothing else sent with it", async () => {
    const { app, state } = build();
    const res = await record(app, {
      step: "you",
      action: "next",
      firstName: "Sam",
    });
    expect(res.status).toBe(204);
    expect(state.welcomeEvents).toEqual([
      { user_id: USER_A, step: "you", action: "next" },
    ]);
  });

  it("refuses a step or an action it doesn't know", async () => {
    const { app, state } = build();
    expect((await record(app, { step: "x", action: "open" })).status).toBe(422);
    expect((await record(app, { step: "you", action: "x" })).status).toBe(422);
    expect(state.welcomeEvents).toEqual([]);
  });

  it("refuses a signed-out visitor", async () => {
    const res = await request(build().app)
      .post("/api/v1/me/welcome/events")
      .send({ step: "you", action: "open" });
    expect(res.status).toBe(401);
  });

  it("shows an admin how far people got, and who stopped", async () => {
    const res = await admin(build().app, "?range=30d");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      range: "30d",
      joined: 1,
      steps: [{ step: "joined", reached: 1, stopped: 1 }],
      stuck: [{ person: { id: USER_A }, step: "joined" }],
    });
  });

  it("shows an admin one member's path, or null for someone from before", async () => {
    const { app } = build();
    expect((await admin(app, `/${USER_A}`)).body).toBeNull();
    await record(app, { step: "you", action: "skip" });
    expect((await admin(app, `/${USER_A}`)).body).toMatchObject({
      finishedAt: null,
      events: [{ step: "you", action: "skip" }],
      errors: [],
    });
  });

  it("shows an admin what people made of the new onboarding", async () => {
    const res = await onboarding(build().app, "?range=30d");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      range: "30d",
      typicalSeconds: 200,
      results: [
        {
          answer: "everyone",
          joined: 1,
          dayOne: { of: 1, games: 4, three: 1 },
          backWeek: { back: 0, of: 0 },
        },
        { answer: "played" },
      ],
      journeys: {
        everyone: [{ step: "joined", passed: 1, nothingToAsk: 0 }],
      },
    });
    expect((await onboarding(build().app, "?range=ever")).status).toBe(422);
  });

  it("has a member's answer and imports on their path, and keeps the new steps from an old tab", async () => {
    const { app, state } = build();
    state.onboardings.push({
      user_id: USER_A,
      aim: "backlog",
      step: "backlog",
      genres: [],
    });
    await record(app, { step: "you", action: "next" });
    await record(app, { step: "import", action: "open", detail: "steam" });
    const { body } = await onboarding(app, `/${USER_A}`);
    expect(body).toMatchObject({
      aim: "backlog",
      firstAim: "backlog",
      events: [
        { step: "you", action: "next" },
        { step: "import", action: "open", detail: "steam" },
      ],
    });
    expect(body.events[0]).not.toHaveProperty("detail");
    const old = await admin(app, `/${USER_A}`);
    expect(old.body.events).toHaveLength(1);
  });

  it("shows a member none of it", async () => {
    const { app } = build();
    expect((await admin(app, "", USER_A)).status).toBe(404);
    expect((await admin(app, `/${USER_A}`, USER_A)).status).toBe(404);
    expect((await onboarding(app, "", USER_A)).status).toBe(404);
    expect((await onboarding(app, `/${USER_A}`, USER_A)).status).toBe(404);
  });

  it("goes in the member's own export", async () => {
    const { app } = build();
    await record(app, { step: "you", action: "open" });
    const res = await request(app)
      .get("/api/v1/profiles/me/export")
      .set("Authorization", authHeader(USER_A));
    expect(res.body.welcomeSteps).toHaveLength(1);
  });
});
