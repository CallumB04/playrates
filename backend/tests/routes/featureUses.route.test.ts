import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed, buildProfile } from "../helpers/fixtures.js";
import { wrappedPublishedKey } from "../../src/modules/wrapped/wrapped.ready.js";

const PRIVATE = "33333333-3333-3333-3333-333333333333";
const setup = (settings: Record<string, unknown> = {}) => {
  const base = baseSeed();
  const built = buildTestApp({
    seed: {
      ...base,
      profiles: [
        ...base.profiles,
        buildProfile({
          id: PRIVATE,
          username: "hidden",
          profile_visibility: "nobody",
        }),
      ],
      settings,
    },
  });
  const use = (body: object, user: string | null = USER_A) => {
    const req = request(built.app).post("/api/v1/me/uses").send(body);
    return user ? req.set("Authorization", authHeader(user)) : req;
  };
  return { ...built, use };
};
const PUBLISHED = { [wrappedPublishedKey(2026)]: "2026-12-10T12:00:00.000Z" };
const wrapped = (username = "frienduser") => ({
  feature: "wrapped",
  username,
  year: 2026,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-12T12:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("keeping that something was used", () => {
  it("counts Pick for me once an hour, with nothing about what was picked", async () => {
    const { use, state } = setup();
    expect((await use({ feature: "pick" })).status).toBe(204);
    await use({ feature: "pick" });
    expect(state.activityEvents).toMatchObject([
      { actor_id: USER_A, kind: "pick_used", game_id: null, data: {} },
    ]);
    vi.setSystemTime(new Date("2026-12-12T13:30:00Z"));
    await use({ feature: "pick" });
    expect(state.activityEvents).toHaveLength(2);
    expect((await use({ feature: "pick", game: "Hades" })).status).toBe(422);
  });

  it("keeps whose Wrapped was opened, and the year", async () => {
    const { use, state } = setup(PUBLISHED);
    expect((await use(wrapped())).status).toBe(204);
    expect(state.activityEvents).toMatchObject([
      { kind: "wrapped_opened", subject_id: USER_B, data: { year: 2026 } },
    ]);
  });

  it("keeps nothing of one that isn't out, or that they may not see", async () => {
    const early = setup();
    await early.use(wrapped());
    expect(early.state.activityEvents).toEqual([]);
    const { use, state } = setup(PUBLISHED);
    expect((await use(wrapped("hidden"))).status).toBe(403);
    expect(state.activityEvents).toEqual([]);
  });

  it("refuses a visitor", async () => {
    const { use } = setup();
    expect((await use({ feature: "pick" }, null)).status).toBe(401);
  });
});
