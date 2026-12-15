import { afterEach, describe, expect, it, vi } from "vitest";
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
  buildProfile,
} from "../helpers/fixtures.js";

const AWAY = "33333333-3333-3333-3333-333333333333";
const LIGHT = "44444444-4444-4444-4444-444444444444";
const ADULT = "55555555-5555-5555-5555-555555555555";

const OPEN = "2026-12-12T17:00:00.000Z";
const NEXT_DAY = "2026-12-13T17:00:00.000Z";
const RECENT = "2026-12-01T00:00:00.000Z";
const IN_2026 = "2026-03-01";

const at = (when: string) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(when));
};

const logsFor = (userId: string, gameIds: number[], from: number) =>
  gameIds.map((gameId, i) =>
    buildGameLog({
      id: from + i,
      user_id: userId,
      game_id: gameId,
      finish_date: IN_2026,
    }),
  );

/**
 * devuser (news on) and frienduser (news off) each have three games in
 * 2026 and were seen lately; away has three but hasn't been seen in four
 * months; light has two; adult has two and an adult game they haven't
 * chosen to see.
 */
const setup = () => {
  const built = buildTestApp({
    seed: {
      ...baseSeed(),
      games: [1, 2, 3, 4].map((id) =>
        buildGame({
          id,
          slug: `game-${id}`,
          title: `Game ${id}`,
          has_sexual_content: id === 4,
        }),
      ),
      profiles: [
        buildProfile({ last_seen_at: RECENT, email_prefs: { news: true } }),
        buildProfile({
          id: USER_B,
          username: "frienduser",
          last_seen_at: RECENT,
          email_prefs: { news: false },
        }),
        buildProfile({
          id: AWAY,
          username: "away",
          last_seen_at: "2026-08-01T00:00:00.000Z",
          email_prefs: { news: true },
        }),
        buildProfile({
          id: LIGHT,
          username: "light",
          last_seen_at: RECENT,
          email_prefs: { news: true },
        }),
        buildProfile({
          id: ADULT,
          username: "adult",
          last_seen_at: RECENT,
          email_prefs: { news: true },
        }),
      ],
      gameLogs: [
        ...logsFor(USER_A, [1, 2, 3], 100),
        ...logsFor(USER_B, [1, 2, 3], 200),
        ...logsFor(AWAY, [1, 2, 3], 300),
        ...logsFor(LIGHT, [1, 2], 400),
        ...logsFor(ADULT, [1, 2, 4], 500),
      ],
    },
  });
  const cron = async (app: Express = built.app) =>
    (
      await request(app)
        .get("/api/v1/cron/nudges")
        .set("Authorization", "Bearer test-cron-secret")
    ).body;
  const told = () =>
    built.state.notifications
      .filter((n) => n.kind === "wrapped_ready")
      .map((n) => n.user_id)
      .sort();
  return { ...built, cron, told };
};

describe("telling members their Wrapped is ready", () => {
  afterEach(() => vi.useRealTimers());

  it("tells each eligible member seen lately once, and not again the next day", async () => {
    at(OPEN);
    const { app, cron, told, state } = setup();

    expect((await cron()).wrapped).toEqual({
      year: 2026,
      members: 2,
      raised: 2,
      emailed: true,
    });
    expect(told()).toEqual([USER_A, USER_B].sort());
    expect(state.notifications.find((n) => n.user_id === USER_A)).toMatchObject(
      { data: { year: 2026 }, dedupe_key: "wrapped:2026" },
    );

    expect((await cron()).wrapped.raised).toBe(0);
    vi.setSystemTime(new Date(NEXT_DAY));
    expect((await cron()).wrapped).toMatchObject({ members: 2, raised: 0 });
    expect(told()).toHaveLength(2);

    const bell = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));
    expect(bell.body.data).toContainEqual(
      expect.objectContaining({ kind: "wrapped_ready", year: 2026 }),
    );
  });

  it("raises nothing outside the days Wrapped is offered", async () => {
    at("2026-12-09T17:00:00.000Z");
    const { cron, told } = setup();
    expect((await cron()).wrapped).toEqual({
      year: null,
      members: 0,
      raised: 0,
      emailed: false,
    });
    expect(told()).toEqual([]);
  });

  it("still tells members in January, about the year before, counting who was seen since", async () => {
    at("2027-01-15T17:00:00.000Z");
    const { cron, state } = setup();
    for (const p of state.profiles) p.last_seen_at = "2027-01-10T00:00:00.000Z";
    expect((await cron()).wrapped).toMatchObject({ year: 2026, raised: 3 });
  });

  it("broadcasts one news email for the year, and not again the next day", async () => {
    at(OPEN);
    const { cron, email } = setup();
    await cron();

    expect(email.broadcasts).toHaveLength(1);
    expect(email.broadcasts[0]!.subject).toBe(
      "PlayRates Wrapped 2026 is ready",
    );
    expect(email.broadcasts[0]!.text).toContain("https://playrates.test/");
    expect(email.broadcasts[0]!.text).not.toContain("devuser");
    // Three, three, three, two, and two once the adult game is left out.
    expect(email.broadcasts[0]!.text).toContain(
      "between 5 members, 13 games played",
    );
    expect(email.sent).toHaveLength(0);

    vi.setSystemTime(new Date(NEXT_DAY));
    expect((await cron()).wrapped.emailed).toBe(false);
    expect(email.broadcasts).toHaveLength(1);
  });

  it("tries the broadcast again the next day when it fails", async () => {
    at(OPEN);
    const { cron, email } = setup();
    email.failSends = true;
    await cron();
    expect(email.broadcasts).toHaveLength(0);

    email.failSends = false;
    vi.setSystemTime(new Date(NEXT_DAY));
    expect((await cron()).wrapped.emailed).toBe(true);
    expect(email.broadcasts).toHaveLength(1);
  });
});
