import { describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { FEEDBACK_PER_DAY } from "@playrates/shared";
import {
  authHeader,
  buildTestApp,
  createPushRecorder,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed, buildProfile } from "../helpers/fixtures.js";

const ADMIN = "33333333-3333-3333-3333-333333333333";

const seed = () => {
  const base = baseSeed();
  return {
    ...base,
    profiles: [
      ...base.profiles,
      buildProfile({ id: ADMIN, username: "admin", is_admin: true }),
    ],
  };
};

const send = (app: Express, body: object, as = USER_A) =>
  request(app)
    .post("/api/v1/feedback")
    .set("Authorization", authHeader(as))
    .send(body);
const admin = (app: Express, path = "", as = ADMIN) =>
  request(app)
    .get(`/api/v1/admin/feedback${path}`)
    .set("Authorization", authHeader(as));

describe("sending feedback", () => {
  it("keeps the score, the message, its kind and the page", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    const res = await send(app, {
      rating: 4,
      kind: "idea",
      message: "  More covers  ",
      page: "/library",
    });
    expect(res.status).toBe(201);
    expect(state.feedback[0]).toMatchObject({
      user_id: USER_A,
      rating: 4,
      kind: "idea",
      message: "More covers",
      page: "/library",
      read_at: null,
    });
  });

  it("takes a score alone, which is no kind of message", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    expect((await send(app, { rating: 5, kind: "idea" })).status).toBe(201);
    expect(state.feedback[0]).toMatchObject({ kind: null, message: null });
  });

  it("refuses one that says nothing, or a page that isn't ours", async () => {
    for (const body of [
      {},
      { message: "   " },
      { rating: 6 },
      { rating: 4, page: "https://elsewhere.example" },
      { rating: 4, page: "//elsewhere.example" },
      { rating: 4, page: "/library?q=something" },
    ]) {
      // Past five a minute it would be the limiter answering.
      const { app, state } = buildTestApp({ seed: seed() });
      expect((await send(app, body)).status, JSON.stringify(body)).toBe(422);
      expect(state.feedback).toEqual([]);
    }
  });

  it("refuses someone signed out", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect(
      (await request(app).post("/api/v1/feedback").send({ rating: 5 })).status,
    ).toBe(401);
  });

  it("stops at a few a day, and starts again the next", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    const sentAt = (iso: string) =>
      Array.from({ length: FEEDBACK_PER_DAY }, (_, i) => ({
        id: i + 1,
        user_id: USER_A,
        rating: 5,
        kind: null,
        message: null,
        page: null,
        created_at: iso,
        read_at: null,
      }));
    state.feedback.push(...sentAt(new Date().toISOString()));
    const refused = await send(app, { rating: 5 });
    expect(refused.status).toBe(429);
    expect(refused.body.error.message).toMatch(/tomorrow/);
    // Someone else's day is their own.
    expect((await send(app, { rating: 5 }, USER_B)).status).toBe(201);

    state.feedback.length = 0;
    state.feedback.push(
      ...sentAt(new Date(Date.now() - 25 * 3600_000).toISOString()),
    );
    expect((await send(app, { rating: 5 })).status).toBe(201);
  });

  it("tells an admin's devices, without what was written", async () => {
    const recorder = createPushRecorder();
    const { app, state, email } = buildTestApp({
      seed: seed(),
      push: recorder.sender,
    });
    for (const as of [ADMIN, USER_B])
      await request(app)
        .post("/api/v1/me/push")
        .set("Authorization", authHeader(as))
        .send({
          endpoint: `https://push.example/${as}`,
          keys: { p256dh: "p256dh-key", auth: "auth-key" },
        });
    await send(app, { kind: "problem", message: "A private worry" });
    await email.flush();
    expect(state.feedback).toHaveLength(1);
    expect(recorder.sent).toEqual([
      {
        endpoint: `https://push.example/${ADMIN}`,
        payload: expect.objectContaining({ title: "New feedback" }),
      },
    ]);
    expect(JSON.stringify(recorder.sent)).not.toContain("private worry");
  });
});

describe("asking for feedback", () => {
  const SECRET = "test-cron-secret";
  const run = (app: Express) =>
    request(app)
      .get("/api/v1/cron/nudges")
      .set("Authorization", `Bearer ${SECRET}`);

  it("asks once, ever, even after the notification is cleared out", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    state.feedbackReady = [USER_A];
    expect((await run(app)).body).toMatchObject({ asked: 1 });
    const asks = () =>
      state.notifications.filter((n) => n.kind === "feedback_ask");
    expect(asks().map((n) => n.user_id)).toEqual([USER_A]);

    state.notifications.length = 0;
    expect((await run(app)).body).toMatchObject({ asked: 0 });
    expect(asks()).toEqual([]);
  });

  it("leaves out someone who has sent some", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    state.feedbackReady = [USER_A];
    await send(app, { rating: 5 });
    expect((await run(app)).body).toMatchObject({ asked: 0 });
  });

  it("stays in the app: no push", async () => {
    const recorder = createPushRecorder();
    const { app, state, email } = buildTestApp({
      seed: seed(),
      push: recorder.sender,
    });
    await request(app)
      .post("/api/v1/me/push")
      .set("Authorization", authHeader(USER_A))
      .send({
        endpoint: "https://push.example/a",
        keys: { p256dh: "p256dh-key", auth: "auth-key" },
      });
    state.feedbackReady = [USER_A];
    await run(app);
    await email.flush();
    expect(recorder.sent).toEqual([]);
  });
});

describe("reading feedback", () => {
  it("is an admin's only, and not there for anyone else", async () => {
    const { app } = buildTestApp({ seed: seed() });
    await send(app, { rating: 5 });
    expect((await admin(app, "", USER_A)).status).toBe(404);
    expect((await admin(app, "/summary", USER_A)).status).toBe(404);
  });

  it("lists what's unread newest first, until it's marked", async () => {
    const { app } = buildTestApp({ seed: seed() });
    await send(app, { rating: 2, page: "/library" });
    await send(app, { kind: "problem", message: "It broke" }, USER_B);

    const first = (await admin(app)).body;
    expect(first.meta.total).toBe(2);
    expect(first.data[0]).toMatchObject({
      kind: "problem",
      message: "It broke",
      rating: null,
      readAt: null,
    });
    // Each with the address to write back to.
    expect(first.data[1]).toMatchObject({
      from: { username: "devuser", email: expect.stringContaining("@") },
      rating: 2,
      page: "/library",
    });
    expect((await admin(app, "?kind=problem")).body.meta.total).toBe(1);

    const attention = async () =>
      (
        await request(app)
          .get("/api/v1/admin/attention")
          .set("Authorization", authHeader(ADMIN))
      ).body.feedback;
    expect(await attention()).toBe(2);
    const mark = (id: number, read: boolean) =>
      request(app)
        .patch(`/api/v1/admin/feedback/${id}`)
        .set("Authorization", authHeader(ADMIN))
        .send({ read });
    expect((await mark(first.data[0].id, true)).status).toBe(204);
    expect(await attention()).toBe(1);
    expect((await admin(app, "?show=read")).body.data[0].id).toBe(
      first.data[0].id,
    );
    await mark(first.data[0].id, false);
    expect(await attention()).toBe(2);
    expect((await mark(99, true)).status).toBe(404);
  });

  it("sums the scores up", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await admin(app, "/summary")).body).toMatchObject({
      average: null,
      people: 0,
    });
  });

  it("is in its sender's export, and nobody else's", async () => {
    const { app } = buildTestApp({ seed: seed() });
    await send(app, { rating: 3 });
    await send(app, { rating: 1 }, USER_B);
    const { body } = await request(app)
      .get("/api/v1/profiles/me/export")
      .set("Authorization", authHeader(USER_A));
    expect(body.feedback.map((f: { rating: number }) => f.rating)).toEqual([3]);
  });
});
