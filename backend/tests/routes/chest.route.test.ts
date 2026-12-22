import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { authHeader, buildTestApp, USER_A } from "../helpers/buildTestApp.js";
import { baseSeed, buildProfile } from "../helpers/fixtures.js";

const as = { Authorization: authHeader(USER_A) };

const setup = (timezone = "UTC") => {
  const built = buildTestApp({
    seed: { ...baseSeed(), profiles: [buildProfile({ timezone })] },
  });
  const today = () => request(built.app).get("/api/v1/me/chest").set(as);
  const open = () => request(built.app).post("/api/v1/me/chest/open").set(as);
  const paid = () =>
    built.state.tokenEvents.filter(
      (e) => e.user_id === USER_A && e.source === "chest",
    );
  return { ...built, today, open, paid };
};

const at = (iso: string) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
};

afterEach(() => vi.useRealTimers());

describe("the daily chest", () => {
  it("waits unopened for a newcomer, at the first step, its range shown", async () => {
    at("2026-12-12T09:00:00Z");
    const { today } = setup();
    const res = await today();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      day: "2026-12-12",
      opened: false,
      step: 1,
      range: { min: 1, max: 3 },
      tokens: null,
      next: { step: 1, range: { min: 1, max: 3 } },
      // The next chest comes with their next day, midnight in UTC here.
      nextAt: "2026-12-13T00:00:00.000Z",
    });
  });

  it("opens once a day, paying tokens in its range, and a second open pays nothing more", async () => {
    at("2026-12-12T09:00:00Z");
    const { open, today, paid } = setup();

    const first = await open();
    expect(first.body.fresh).toBe(true);
    expect(first.body.tokens).toBeGreaterThanOrEqual(1);
    expect(first.body.tokens).toBeLessThanOrEqual(3);
    expect(first.body.next).toEqual({ step: 2, range: { min: 2, max: 4 } });

    const again = await open();
    expect(again.body).toMatchObject({
      fresh: false,
      tokens: first.body.tokens,
    });
    expect(paid()).toHaveLength(1);
    expect((await today()).body).toMatchObject({
      opened: true,
      tokens: first.body.tokens,
    });
  });

  it("steps up for each day in a row, to five at most", async () => {
    const { open } = setup();
    const steps = [];
    for (const day of [10, 11, 12, 13, 14, 15, 16]) {
      at(`2026-12-${day}T12:00:00Z`);
      steps.push((await open()).body.step);
    }
    expect(steps).toEqual([1, 2, 3, 4, 5, 5, 5]);
  });

  it("slips back a step for each day missed, never below one", async () => {
    const { open, today } = setup();
    for (const day of [1, 2, 3, 4]) {
      at(`2026-12-0${day}T12:00:00Z`);
      await open();
    }
    at("2026-12-07T12:00:00Z");
    expect((await today()).body.step).toBe(2);
    at("2026-12-20T12:00:00Z");
    expect((await today()).body.step).toBe(1);
  });

  it("turns over at the member's own midnight, not the server's", async () => {
    // Past midnight in Auckland while it's still the 12th in London.
    at("2026-12-12T12:30:00Z");
    const { open, today } = setup("Pacific/Auckland");
    expect((await open()).body.day).toBe("2026-12-13");
    at("2026-12-12T23:00:00Z");
    expect((await today()).body).toMatchObject({
      day: "2026-12-13",
      opened: true,
    });
  });

  it("is only for someone signed in", async () => {
    const { app } = setup();
    expect((await request(app).get("/api/v1/me/chest")).status).toBe(401);
    expect((await request(app).post("/api/v1/me/chest/open")).status).toBe(401);
  });

  it("goes in the account export, and goes with the account", async () => {
    at("2026-12-12T09:00:00Z");
    const { app, open, state } = setup();
    await open();
    const exported = await request(app)
      .get("/api/v1/profiles/me/export")
      .set(as);
    expect(exported.body.dailyChests).toHaveLength(1);
    await request(app).delete("/api/v1/profiles/me").set(as);
    expect(state.dailyChests).toEqual([]);
  });
});
