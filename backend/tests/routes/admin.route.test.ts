import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import {
  ANNOUNCEMENT_BODY_MAX,
  ANNOUNCEMENT_TITLE_MAX,
} from "@playrates/shared";
import {
  USER_A,
  USER_B,
  authHeader,
  buildTestApp,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildExternalGame,
  buildGame,
  buildGameLog,
  buildMessage,
  buildProfile,
  buildThread,
} from "../helpers/fixtures.js";
import type {
  GamePage,
  GamesProvider,
} from "../../src/providers/games/GamesProvider.js";

const ADMIN = "33333333-3333-3333-3333-333333333333";

const releaseNotes = (title: string) => ({
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: title }] },
    { type: "paragraph", content: [{ type: "text", text: "Fixed things." }] },
  ],
});

const seed = () => {
  const base = baseSeed();
  return {
    ...base,
    profiles: [
      ...base.profiles,
      buildProfile({ id: ADMIN, username: "calbgyn", is_admin: true }),
    ],
    communityThreads: [
      buildThread(),
      buildThread({
        id: 7,
        subject_kind: "patch_notes",
        game_id: null,
        title: "PlayRates patch notes",
        author_id: ADMIN,
      }),
    ],
    communityMessages: [
      buildMessage({ id: 1, is_opening: true }),
      buildMessage({
        id: 40,
        thread_id: 7,
        author_id: ADMIN,
        is_opening: true,
        body: releaseNotes("v1.0 Launch"),
        created_at: "2026-09-20T10:00:00Z",
      }),
      buildMessage({
        id: 41,
        thread_id: 7,
        author_id: ADMIN,
        body: releaseNotes("v1.1 Lists"),
        created_at: "2026-09-26T10:00:00Z",
      }),
      buildMessage({
        id: 42,
        thread_id: 7,
        author_id: ADMIN,
        body: releaseNotes("Pulled"),
        created_at: "2026-09-27T10:00:00Z",
        deleted_at: "2026-09-27T10:05:00Z",
      }),
    ],
  };
};

const external = buildExternalGame;

const stubProvider = (overrides: Partial<GamesProvider> = {}): GamesProvider => ({
  name: "stub",
  isConfigured: true,
  search: vi.fn(async () => []),
  getById: vi.fn(async () => null),
  listByPopularity: vi.fn(async () => ({ games: [], total: 0, hasNext: false })),
  listByDate: vi.fn(async () => ({ games: [], total: 0, hasNext: false })),
  trendingIds: vi.fn(async () => []),
  backdropsOf: vi.fn(async () => []),
  fromSteam: vi.fn(async () => new Map()),
  getByIds: vi.fn(async () => []),
  onSwitch2Since: vi.fn(async () => []),
  allTimesToBeat: vi.fn(async () => []),
  timesToBeatOf: vi.fn(async () => []),
  ...overrides,
});

const announcement = {
  tone: "update",
  title: "Lists are here",
  body: "Make a list of anything and share it with friends.",
  link: "/community",
};

/** Every admin endpoint, so the gate is proven for all of them rather than
 *  for the ones someone remembered to test. */
const ENDPOINTS: { method: "get" | "post" | "patch" | "put"; path: string; body?: object }[] = [
  { method: "get", path: "/api/v1/admin/stats/overview" },
  { method: "get", path: "/api/v1/admin/stats/staying" },
  { method: "get", path: "/api/v1/admin/stats/users" },
  { method: "get", path: "/api/v1/admin/activity" },
  { method: "get", path: "/api/v1/admin/activity/counts" },
  { method: "get", path: "/api/v1/admin/users" },
  { method: "get", path: `/api/v1/admin/users/${USER_A}` },
  { method: "get", path: "/api/v1/admin/games/events" },
  { method: "get", path: "/api/v1/admin/games/igdb-usage" },
  { method: "get", path: "/api/v1/admin/games/search?q=witcher" },
  {
    method: "post",
    path: "/api/v1/admin/games/pull",
    body: { windowDays: 7, includeUpcoming: false, maxPages: 1 },
  },
  { method: "post", path: "/api/v1/admin/games/import", body: { igdbId: 1942 } },
  { method: "post", path: "/api/v1/admin/games/1/resync" },
  { method: "patch", path: "/api/v1/admin/games/1", body: { isTrending: false } },
  { method: "get", path: "/api/v1/admin/announcements" },
  { method: "post", path: "/api/v1/admin/announcements", body: announcement },
  { method: "post", path: "/api/v1/admin/announcements/test", body: announcement },
  { method: "post", path: "/api/v1/admin/announcements/1/retract" },
  { method: "get", path: "/api/v1/admin/patch-notes" },
  { method: "post", path: "/api/v1/admin/patch-notes/41/announce" },
  { method: "post", path: "/api/v1/admin/patch-notes/41/test" },
  { method: "get", path: "/api/v1/admin/email/audience" },
  { method: "post", path: "/api/v1/admin/email/digest/test" },
  { method: "get", path: "/api/v1/admin/email/stats" },
  { method: "get", path: "/api/v1/admin/email/messages" },
  { method: "get", path: "/api/v1/admin/health" },
  { method: "get", path: "/api/v1/admin/attention" },
  { method: "post", path: "/api/v1/admin/job-failures/1/dismiss" },
  { method: "get", path: "/api/v1/admin/glance" },
  { method: "get", path: "/api/v1/admin/wrapped" },
  { method: "get", path: "/api/v1/admin/wrapped/audience" },
  { method: "post", path: "/api/v1/admin/wrapped/publish" },
  { method: "get", path: "/api/v1/admin/progress" },
  { method: "get", path: "/api/v1/admin/errors" },
  { method: "get", path: "/api/v1/admin/client-errors" },
  { method: "get", path: "/api/v1/admin/cohorts" },
];

const call = (
  app: Parameters<typeof request>[0],
  { method, path, body }: (typeof ENDPOINTS)[number],
  userId?: string,
) => {
  let req = request(app)[method](path);
  if (userId) req = req.set("Authorization", authHeader(userId));
  return body ? req.send(body) : req;
};

describe("admin gate", () => {
  it.each(ENDPOINTS)("$method $path refuses anyone signed out", async (endpoint) => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await call(app, endpoint)).status).toBe(401);
  });

  it.each(ENDPOINTS)(
    "$method $path looks absent to a signed-in user who is not the admin",
    async (endpoint) => {
      const { app, state } = buildTestApp({ seed: seed() });
      const before = JSON.stringify(state.notifications);

      const response = await call(app, endpoint, USER_A);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("not_found");
      // and nothing happened on the way to the refusal
      expect(JSON.stringify(state.notifications)).toBe(before);
    },
  );

  it("lets the admin in", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .get("/api/v1/admin/stats/overview?range=7d")
      .set("Authorization", authHeader(ADMIN));

    expect(response.status).toBe(200);
    expect(response.body.totals.users).toBe(3);
    expect(response.body.bucket).toBe("day");
  });

  it("takes the flag away at once when it is revoked", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    state.profiles.find((p) => p.id === ADMIN)!.is_admin = false;

    const response = await request(app)
      .get("/api/v1/admin/health")
      .set("Authorization", authHeader(ADMIN));

    expect(response.status).toBe(404);
  });
});

describe("do people stay", () => {
  it("answers for the period asked, with a curve as long as it", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const get = (range: string) =>
      request(app)
        .get(`/api/v1/admin/stats/staying?range=${range}`)
        .set("Authorization", authHeader(ADMIN));

    const month = await get("30d");
    expect(month.status).toBe(200);
    expect(month.body.range).toBe("30d");
    expect(month.body.current.backWeek).toEqual({ of: 2, back: 1 });
    expect(month.body.invited).toEqual({
      joined: 1,
      backWeek: { of: 1, back: 1 },
    });
    expect(month.body.curve).toHaveLength(30);
    expect(month.body.curve[0]).toEqual({
      day: 1,
      everyone: { of: 4, back: 3 },
      invited: { of: 1, back: 1 },
    });

    expect((await get("12m")).body.curve).toHaveLength(180);
    expect((await get("forever")).status).toBe(422);
  });
});

describe("admin progress", () => {
  it("counts progress across every member", async () => {
    const { app, state, repos } = buildTestApp({ seed: seed() });
    await repos.progress.awardXp(USER_A, "quest", "q", 700);
    await repos.progress.awardTokens(USER_A, "test", "t", 150);
    await repos.progress.buy(USER_A, "frame_neon");
    state.reviewVotes.push({ review_id: 1, user_id: ADMIN, reaction: "fire" });

    const response = await request(app)
      .get("/api/v1/admin/progress")
      .set("Authorization", authHeader(ADMIN));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      members: 3,
      xp: { total: 700 },
      tokens: { earned: 150, spent: 120, held: 30 },
      shop: [{ item: "frame_neon", sold: 1, tokens: 120 }],
      reactions: [{ reaction: "fire", count: 1 }],
    });
    // 700 XP is level 5; the other two are still on 1.
    expect(response.body.levels.slice(0, 2)).toEqual([
      { label: "1 to 4", members: 2 },
      { label: "5 to 9", members: 1 },
    ]);
    expect(response.body.topPlayers[0]).toMatchObject({ xp: 700, level: 5 });
  });
});

describe("public health", () => {
  it("answers under /api, where the host routes requests", async () => {
    const { app } = buildTestApp();
    const response = await request(app).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("admin announcements", () => {
  const send = (app: Parameters<typeof request>[0], body: object, path = "") =>
    request(app)
      .post(`/api/v1/admin/announcements${path}`)
      .set("Authorization", authHeader(ADMIN))
      .send(body);

  it("delivers one copy to every account", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const response = await send(app, announcement);

    expect(response.status).toBe(201);
    expect(response.body.recipientCount).toBe(3);
    const copies = state.notifications.filter((n) => n.kind === "announcement");
    expect(copies.map((n) => n.user_id).sort()).toEqual(
      [USER_A, USER_B, ADMIN].sort(),
    );
  });

  it("shows in a user's bell with its tone, words and link", async () => {
    const { app } = buildTestApp({ seed: seed() });
    await send(app, announcement);

    const feed = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));

    expect(feed.body.data[0]).toMatchObject({
      kind: "announcement",
      tone: "update",
      title: announcement.title,
      body: announcement.body,
      link: "/community",
      isTest: false,
    });
  });

  it.each([
    ["a title over the limit", { title: "x".repeat(ANNOUNCEMENT_TITLE_MAX + 1) }],
    ["a body over the limit", { body: "x".repeat(ANNOUNCEMENT_BODY_MAX + 1) }],
    ["an empty title", { title: "   " }],
    ["an unknown tone", { tone: "shouting" }],
    ["a link to another site", { link: "https://example.com" }],
    ["a protocol-relative link", { link: "//example.com/phish" }],
  ])("refuses %s", async (_label, override) => {
    const { app, state } = buildTestApp({ seed: seed() });

    const response = await send(app, { ...announcement, ...override });

    expect(response.status).toBe(422);
    expect(state.notifications.some((n) => n.kind === "announcement")).toBe(false);
  });

  it("sends a test only to the admin, and keeps it out of the history", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const response = await send(app, announcement, "/test");

    expect(response.status).toBe(204);
    const copies = state.notifications.filter((n) => n.kind === "announcement");
    expect(copies).toHaveLength(1);
    expect(copies[0]!.user_id).toBe(ADMIN);

    const history = await request(app)
      .get("/api/v1/admin/announcements")
      .set("Authorization", authHeader(ADMIN));
    expect(history.body).toEqual([]);

    const feed = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(ADMIN));
    expect(feed.body.data[0]).toMatchObject({ kind: "announcement", isTest: true });
  });

  it("leaves email out unless asked", async () => {
    const { app, email } = buildTestApp({ seed: seed() });
    const response = await send(app, announcement);
    expect(response.body.emailedAt).toBeNull();
    expect(email.broadcasts).toHaveLength(0);
  });

  it("emails it as a broadcast too, with Resend's own way out", async () => {
    const { app, state, email } = buildTestApp({ seed: seed() });

    const response = await send(app, { ...announcement, email: true });

    expect(response.status).toBe(201);
    expect(response.body.emailedAt).toEqual(expect.any(String));
    expect(email.broadcasts).toHaveLength(1);
    expect(email.broadcasts[0]).toMatchObject({ subject: announcement.title });
    expect(email.broadcasts[0]!.html).toContain("{{{RESEND_UNSUBSCRIBE_URL}}}");
    expect(email.broadcasts[0]!.html).toContain("https://playrates.test/community");
    expect(state.announcements[0]!.email_broadcast_id).toBe("broadcast-1");
    // Nothing goes one by one: the broadcast is the send.
    expect(email.sent).toHaveLength(0);
  });

  it("still sends it in-app when the email fails", async () => {
    const { app, email } = buildTestApp({ seed: seed() });
    email.failSends = true;
    const response = await send(app, { ...announcement, email: true });
    expect(response.status).toBe(201);
    expect(response.body.recipientCount).toBe(3);
    expect(response.body.emailedAt).toBeNull();
  });

  it("emails a test to the admin's own address only", async () => {
    const { app, email } = buildTestApp({ seed: seed() });

    const response = await send(app, { ...announcement, email: true }, "/test");

    expect(response.status).toBe(204);
    expect(email.broadcasts).toHaveLength(0);
    expect(email.sent.map((m) => m.to)).toEqual([`${ADMIN}@example.test`]);
    expect(email.sent[0]!.html).not.toContain("RESEND_UNSUBSCRIBE_URL");
    expect(email.sent[0]!.html).toContain("https://playrates.test/settings?section=emails");
  });

  it("says how many a news email would reach", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    state.profiles[0]!.email_prefs = { news: false };

    const response = await request(app)
      .get("/api/v1/admin/email/audience")
      .set("Authorization", authHeader(ADMIN));

    expect(response.body).toEqual({ newsSubscribers: 2 });
  });

  it("shows how email is going, broadcasts apart", async () => {
    const { app } = buildTestApp({ seed: seed() });
    await send(app, { ...announcement, email: true });

    const response = await request(app)
      .get("/api/v1/admin/email/stats")
      .set("Authorization", authHeader(ADMIN));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      last24h: { sent: 0, capped: 0, failed: 0 },
      broadcasts: { count: 1, recipients: 3 },
      newsSubscribers: 3,
    });
    expect(response.body.days).toHaveLength(30);
  });

  it("lists who each email went to, newest first, a page at a time", async () => {
    const { app } = buildTestApp({ seed: seed() });
    for (const title of ["One", "Two", "Three"]) {
      await request(app)
        .post("/api/v1/admin/announcements/test")
        .set("Authorization", authHeader(ADMIN))
        .send({ ...announcement, title, email: true });
    }
    const read = async (query: string) =>
      (
        await request(app)
          .get(`/api/v1/admin/email/messages?${query}`)
          .set("Authorization", authHeader(ADMIN))
      ).body;

    const first = await read("limit=2");
    expect(first.data.map((m: { subject: string }) => m.subject)).toEqual([
      expect.stringContaining("Three"),
      expect.stringContaining("Two"),
    ]);
    expect(first.data[0]).toMatchObject({
      kind: "news_test",
      status: "sent",
      broadcast: false,
      to: expect.stringContaining("@"),
      member: { username: expect.any(String) },
    });

    const rest = await read(`limit=2&before=${first.nextBefore}`);
    expect(rest.data).toHaveLength(1);
    expect(rest.nextBefore).toBeNull();
    expect((await read("group=problems")).data).toEqual([]);
  });

  it("never ends a page partway through a broadcast, so its count is everyone", async () => {
    const { app } = buildTestApp({ seed: seed() });
    await send(app, { ...announcement, title: "Older", email: true });
    await send(app, { ...announcement, title: "Newer", email: true });
    const read = async (query: string) =>
      (
        await request(app)
          .get(`/api/v1/admin/email/messages?${query}`)
          .set("Authorization", authHeader(ADMIN))
      ).body;

    const first = await read("limit=1");
    expect(first.data).toHaveLength(3);
    expect(
      first.data.every(
        (m: { subject: string; broadcast: boolean }) =>
          m.broadcast && m.subject.includes("Newer"),
      ),
    ).toBe(true);

    const rest = await read(`limit=1&before=${first.nextBefore}`);
    expect(rest.data).toHaveLength(3);
    expect(rest.nextBefore).toBeNull();
  });

  it("refuses a member filter that isn't an id", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .get("/api/v1/admin/email/messages?userId=ana")
      .set("Authorization", authHeader(ADMIN));
    expect(response.status).toBe(422);
  });

  it("counts reads, and retracting takes every copy back", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    const { body: sent } = await send(app, announcement);
    state.notifications.find((n) => n.user_id === USER_A)!.read_at =
      new Date().toISOString();

    const history = await request(app)
      .get("/api/v1/admin/announcements")
      .set("Authorization", authHeader(ADMIN));
    expect(history.body[0]).toMatchObject({ recipientCount: 3, readCount: 1 });

    const retracted = await request(app)
      .post(`/api/v1/admin/announcements/${sent.id}/retract`)
      .set("Authorization", authHeader(ADMIN));

    expect(retracted.status).toBe(200);
    expect(retracted.body.retractedAt).not.toBeNull();
    expect(state.notifications.some((n) => n.kind === "announcement")).toBe(false);
  });

  it("404s retracting one that does not exist", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .post("/api/v1/admin/announcements/424242/retract")
      .set("Authorization", authHeader(ADMIN));
    expect(response.status).toBe(404);
  });
});

describe("admin catalogue controls", () => {
  const admin = (req: request.Test) => req.set("Authorization", authHeader(ADMIN));

  it("pulls page by page up to the cap, counting new and known games", async () => {
    const pages: GamePage[] = [
      // 1942 is the seeded Witcher, so it is an update, not an addition
      { games: [external(1942, "The Witcher 3"), external(10)], total: 90, hasNext: true },
      { games: [external(11), external(12)], total: 90, hasNext: true },
      { games: [external(13)], total: 90, hasNext: true },
    ];
    const listByDate = vi.fn(async ({ page }: { page: number }) => pages[page - 1]!);
    const { app, state } = buildTestApp({
      seed: seed(),
      provider: stubProvider({ listByDate }),
    });

    const response = await admin(
      request(app).post("/api/v1/admin/games/pull"),
    ).send({ windowDays: 30, includeUpcoming: true, maxPages: 2 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      pages: 2,
      fetched: 4,
      added: 3,
      updated: 1,
      hasMore: true,
    });
    expect(listByDate).toHaveBeenCalledTimes(2);
    expect(state.games.map((g) => g.igdb_id)).toEqual(
      expect.arrayContaining([10, 11, 12]),
    );
    expect(state.gameEvents.at(-1)).toMatchObject({
      kind: "manual_pull",
      source: "manual_pull",
      actor_id: ADMIN,
    });
  });

  it("stops at the last page even under the cap", async () => {
    const listByDate = vi.fn(async () => ({
      games: [external(20)],
      total: 1,
      hasNext: false,
    }));
    const { app } = buildTestApp({ seed: seed(), provider: stubProvider({ listByDate }) });

    const response = await admin(request(app).post("/api/v1/admin/games/pull")).send({
      windowDays: 7,
      includeUpcoming: false,
      maxPages: 5,
    });

    expect(response.body).toMatchObject({ pages: 1, added: 1, hasMore: false });
    expect(listByDate).toHaveBeenCalledOnce();
  });

  it("refuses more than five pages, since each one spends the allowance", async () => {
    const { app } = buildTestApp({ seed: seed(), provider: stubProvider() });
    const response = await admin(request(app).post("/api/v1/admin/games/pull")).send({
      windowDays: 7,
      includeUpcoming: false,
      maxPages: 6,
    });
    expect(response.status).toBe(422);
  });

  it("503s a pull with no provider configured", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await admin(request(app).post("/api/v1/admin/games/pull")).send({
      windowDays: 7,
      includeUpcoming: false,
      maxPages: 1,
    });
    expect(response.status).toBe(503);
  });

  it("sets and clears trending, logging who did it", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const response = await admin(request(app).patch("/api/v1/admin/games/1")).send({
      isTrending: false,
    });

    expect(response.status).toBe(200);
    expect(response.body.isTrending).toBe(false);
    expect(state.games[0]!.is_trending).toBe(false);
    expect(state.gameEvents).toEqual([
      expect.objectContaining({ kind: "trending_cleared", actor_id: ADMIN, game_id: 1 }),
    ]);
  });

  it("re-syncs a game's details now", async () => {
    const getById = vi.fn(async () => ({
      ...external(1942, "The Witcher 3: Wild Hunt"),
      description: "Fresh from IGDB.",
    }));
    const { app, state } = buildTestApp({ seed: seed(), provider: stubProvider({ getById }) });

    const response = await admin(request(app).post("/api/v1/admin/games/1/resync"));

    expect(response.status).toBe(200);
    expect(getById).toHaveBeenCalledWith(1942);
    expect(state.games[0]!.description).toBe("Fresh from IGDB.");
    expect(state.gameEvents.at(-1)).toMatchObject({
      kind: "details_resynced",
      data: expect.objectContaining({ ok: true }),
    });
  });

  it("reports a failed re-sync, and logs why", async () => {
    const getById = vi.fn(async () => {
      throw new Error("IGDB responded 503");
    });
    const { app, state } = buildTestApp({ seed: seed(), provider: stubProvider({ getById }) });

    const response = await admin(request(app).post("/api/v1/admin/games/1/resync"));

    expect(response.status).toBe(502);
    expect(state.gameEvents.map((e) => e.kind)).toEqual([
      "details_backfill_failed",
      "details_resynced",
    ]);
    expect(state.gameEvents[0]!.data.error).toBe("IGDB responded 503");
  });

  it("refuses to re-sync a game that is not linked to IGDB", async () => {
    const base = seed();
    const { app } = buildTestApp({
      seed: { ...base, games: [buildGame({ igdb_id: null })] },
      provider: stubProvider(),
    });
    const response = await admin(request(app).post("/api/v1/admin/games/1/resync"));
    expect(response.status).toBe(422);
  });

  it("logs a search that fell through to IGDB, with what it brought in", async () => {
    const provider = stubProvider({
      search: vi.fn(async () => [external(50, "Hades II"), external(1942)]),
    });
    const { app, state } = buildTestApp({ seed: seed(), provider });

    await request(app)
      .get("/api/v1/games/search?q=hades")
      .set("Authorization", authHeader(USER_A));

    expect(state.gameEvents).toEqual([
      expect.objectContaining({
        kind: "search_pull",
        source: "search",
        actor_id: USER_A,
        data: expect.objectContaining({ term: "hades", fetched: 2, added: 1 }),
      }),
    ]);
  });
});

describe("admin feeds", () => {
  it("pages the activity log newest first by cursor", async () => {
    const events = Array.from({ length: 5 }, (_, i) => ({
      id: i + 1,
      actor_id: USER_A,
      kind: "log_added",
      game_id: 1,
      subject_id: String(i + 1),
      data: { status: "playing" },
      created_at: new Date(2026, 8, i + 1).toISOString(),
    }));
    const { app } = buildTestApp({ seed: { ...seed(), activityEvents: events } });
    const get = (query: string) =>
      request(app)
        .get(`/api/v1/admin/activity?${query}`)
        .set("Authorization", authHeader(ADMIN));

    const first = await get("limit=2");
    expect(first.body.data.map((e: { id: number }) => e.id)).toEqual([5, 4]);
    expect(first.body.nextBefore).toBe(4);
    expect(first.body.data[0]).toMatchObject({
      group: "logs",
      actor: { id: USER_A },
      game: { id: 1 },
    });

    const last = await get("limit=2&before=2");
    expect(last.body.data.map((e: { id: number }) => e.id)).toEqual([1]);
    expect(last.body.nextBefore).toBeNull();
  });

  it("filters the activity log by group", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        activityEvents: [
          { id: 1, actor_id: USER_A, kind: "signup", game_id: null, subject_id: null, data: {}, created_at: "2026-09-01T00:00:00Z" },
          { id: 2, actor_id: USER_A, kind: "review_posted", game_id: 1, subject_id: "9", data: {}, created_at: "2026-09-02T00:00:00Z" },
        ],
      },
    });
    const response = await request(app)
      .get("/api/v1/admin/activity?group=account")
      .set("Authorization", authHeader(ADMIN));
    expect(response.body.data.map((e: { kind: string }) => e.kind)).toEqual(["signup"]);
  });

  describe("narrowed to a game and a period", () => {
    const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
    const event = (id: number, kind: string, gameId: number | null, at: string) => ({
      id,
      actor_id: USER_A,
      kind,
      game_id: gameId,
      subject_id: null,
      data: {},
      created_at: at,
    });
    const events = [
      event(1, "level_up", null, hoursAgo(24 * 40)),
      event(2, "list_game_added", 1, hoursAgo(24 * 3)),
      event(3, "log_added", 2, hoursAgo(5)),
      event(4, "list_game_added", 1, hoursAgo(2)),
      event(5, "retired_kind", null, hoursAgo(1)),
    ];
    const get = async (path: string) => {
      const { app } = buildTestApp({ seed: { ...seed(), activityEvents: events } });
      return request(app).get(path).set("Authorization", authHeader(ADMIN));
    };
    const ids = (body: { data: { id: number }[] }) => body.data.map((e) => e.id);

    it("keeps to one game, and to the last day or week", async () => {
      expect(ids((await get("/api/v1/admin/activity?gameId=1")).body)).toEqual([4, 2]);
      expect(ids((await get("/api/v1/admin/activity?period=day")).body)).toEqual([5, 4, 3]);
      expect(ids((await get("/api/v1/admin/activity?period=week&group=lists")).body)).toEqual([4, 2]);
    });

    it("counts each kind in the same scope, leaving out kinds it doesn't know", async () => {
      expect((await get("/api/v1/admin/activity/counts")).body).toEqual({
        level_up: 1,
        list_game_added: 2,
        log_added: 1,
      });
      expect((await get("/api/v1/admin/activity/counts?period=week&gameId=1")).body).toEqual({
        list_game_added: 2,
      });
    });

    it("refuses a period it doesn't know", async () => {
      expect((await get("/api/v1/admin/activity?period=year")).status).toBe(422);
    });
  });

  it("finds users by name, with their counts", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .get("/api/v1/admin/users?q=friend")
      .set("Authorization", authHeader(ADMIN));
    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0]).toMatchObject({
      username: "frienduser",
      logCount: 0,
    });
  });

  it("says how far each user got on their way in, and what they came for", async () => {
    const base = seed();
    const { app, state } = buildTestApp({
      seed: {
        ...base,
        profiles: base.profiles.map((p) =>
          p.id === USER_A ? { ...p, onboarded_at: null } : p,
        ),
      },
    });
    state.onboardings.push({
      user_id: USER_A,
      aim: "backlog",
      step: "spin",
      genres: [],
    });
    const response = await request(app)
      .get("/api/v1/admin/users")
      .set("Authorization", authHeader(ADMIN));
    const steps = Object.fromEntries(
      response.body.data.map((u: { id: string; step: string; aim: string }) => [
        u.id,
        [u.step, u.aim],
      ]),
    );
    expect(steps).toMatchObject({
      [USER_A]: ["spin", "backlog"],
      [ADMIN]: ["done", null],
    });
  });

  it("orders users by how many games they've logged, most first", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [
          buildGameLog({ id: 1, user_id: USER_B }),
          buildGameLog({ id: 2, user_id: USER_B, game_id: 2 }),
          buildGameLog({ id: 3, user_id: USER_A }),
        ],
      },
    });
    const response = await request(app)
      .get("/api/v1/admin/users?sort=logs")
      .set("Authorization", authHeader(ADMIN));
    expect(
      response.body.data.map((u: { username: string; logCount: number }) => [
        u.username,
        u.logCount,
      ]),
    ).toEqual([
      ["frienduser", 2],
      ["devuser", 1],
      ["calbgyn", 0],
    ]);
  });

  it("reports health, with the database reachable", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .get("/api/v1/admin/health")
      .set("Authorization", authHeader(ADMIN));
    expect(response.status).toBe(200);
    expect(response.body.database.ok).toBe(true);
    expect(response.body.igdb.configured).toBe(false);
  });
});

describe("what needs the admin", () => {
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  const report = (id: number, status: string) => ({
    id,
    reporter_id: USER_A,
    target_type: "message",
    target_id: "1",
    reason: "spam",
    details: null,
    status,
    created_at: hoursAgo(2),
    resolved_at: null,
    resolved_by: null,
  });
  const serverError = (id: number, at: string) => ({
    id,
    status: 500,
    code: "internal",
    method: "GET",
    path: "/api/v1/games",
    message: "boom",
    request_id: null,
    user_id: null,
    stack: null,
    created_at: at,
  });
  const attention = (app: Parameters<typeof request>[0]) =>
    request(app).get("/api/v1/admin/attention").set("Authorization", authHeader(ADMIN));

  const jobError = (id: number, job: string, at: string) => ({
    ...serverError(id, at),
    code: "job_failed",
    method: "CRON",
    path: `/cron/${job}`,
  });
  const dismiss = (app: Parameters<typeof request>[0], id: number) =>
    request(app)
      .post(`/api/v1/admin/job-failures/${id}/dismiss`)
      .set("Authorization", authHeader(ADMIN));

  it("lists each job that failed once, apart from the other errors", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        serverErrors: [
          jobError(1, "tidy", hoursAgo(24 * 8)),
          jobError(2, "releases", hoursAgo(50)),
          jobError(3, "trending", hoursAgo(2)),
          jobError(4, "trending", hoursAgo(2)),
          jobError(5, "gone", hoursAgo(1)),
          serverError(6, hoursAgo(1)),
        ],
      },
    });
    expect((await attention(app)).body).toMatchObject({
      serverErrors: 1,
      jobs: [
        { id: 4, name: "Trending games job" },
        { id: 2, name: "Release dates job" },
      ],
    });
  });

  it("hides a dismissed job until it fails again", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...seed(),
        serverErrors: [
          jobError(1, "releases", hoursAgo(3)),
          jobError(2, "trending", hoursAgo(2)),
        ],
      },
    });

    expect((await dismiss(app, 2)).status).toBe(204);
    expect((await attention(app)).body.jobs).toEqual([
      { id: 1, name: "Release dates job" },
    ]);

    state.serverErrors.push(jobError(3, "trending", hoursAgo(0)));
    expect((await attention(app)).body.jobs).toEqual([
      { id: 3, name: "Trending games job" },
      { id: 1, name: "Release dates job" },
    ]);
  });

  it("404s dismissing what isn't a failed job", async () => {
    const { app } = buildTestApp({
      seed: { ...seed(), serverErrors: [serverError(1, hoursAgo(1))] },
    });
    expect((await dismiss(app, 1)).status).toBe(404);
    expect((await dismiss(app, 99)).status).toBe(404);
  });

  it("counts open reports and the last day's errors", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        contentReports: [report(1, "open"), report(2, "open"), report(3, "resolved"), report(4, "dismissed")],
        serverErrors: [serverError(1, hoursAgo(30)), serverError(2, hoursAgo(1))],
        clientErrors: [
          {
            id: 1,
            message: "Chunk failed",
            stack: null,
            path: "/",
            user_agent: null,
            build: null,
            user_id: null,
            created_at: hoursAgo(3),
          },
        ],
      },
    });

    const response = await attention(app);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ reports: 2, serverErrors: 1, clientErrors: 1 });
  });

  it("counts only the patch notes posted since the newest one that went out", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await attention(app)).body.patchNotes).toBe(2);

    await request(app)
      .post("/api/v1/admin/patch-notes/40/announce")
      .set("Authorization", authHeader(ADMIN));
    expect((await attention(app)).body.patchNotes).toBe(1);

    await request(app)
      .post("/api/v1/admin/patch-notes/41/announce")
      .set("Authorization", authHeader(ADMIN));
    expect((await attention(app)).body).toMatchObject({
      reports: 0,
      serverErrors: 0,
      clientErrors: 0,
      patchNotes: 0,
    });
  });

  it("flags Wrapped from 1 December until it's sent, and not before", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-30T12:00:00.000Z"));
      const { app } = buildTestApp({ seed: seed() });
      expect((await attention(app)).body.wrapped).toBeNull();

      vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
      expect((await attention(app)).body.wrapped).toEqual({
        year: 2026,
        open: false,
      });

      vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
      expect((await attention(app)).body.wrapped).toEqual({
        year: 2026,
        open: true,
      });
      const sent = await request(app)
        .post("/api/v1/admin/wrapped/publish")
        .set("Authorization", authHeader(ADMIN));
      expect(sent.status).toBe(200);
      expect((await attention(app)).body.wrapped).toBeNull();

      const status = await request(app)
        .get("/api/v1/admin/wrapped")
        .set("Authorization", authHeader(ADMIN));
      expect(status.body).toMatchObject({
        year: 2026,
        open: true,
        publishedAt: "2026-12-10T12:00:00.000Z",
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("admin glance", () => {
  const glance = (app: Parameters<typeof request>[0]) =>
    request(app).get("/api/v1/admin/glance").set("Authorization", authHeader(ADMIN));

  it("says who read the newest announcement that wasn't taken back", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await glance(app)).body).toMatchObject({
      emails: { sent: 0, capped: 0, failed: 0 },
      announcement: null,
    });

    const send = (title: string) =>
      request(app)
        .post("/api/v1/admin/announcements")
        .set("Authorization", authHeader(ADMIN))
        .send({ tone: "info", title, body: "Words." });
    await send("First");
    const second = await send("Second");
    expect((await glance(app)).body.announcement).toMatchObject({
      title: "Second",
      readCount: 0,
    });

    await request(app)
      .post(`/api/v1/admin/announcements/${second.body.id}/retract`)
      .set("Authorization", authHeader(ADMIN));
    expect((await glance(app)).body.announcement.title).toBe("First");
  });

  it("follows Wrapped in its season only", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-30T12:00:00.000Z"));
      const { app } = buildTestApp({ seed: seed() });
      expect((await glance(app)).body.wrapped).toBeNull();

      vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
      expect((await glance(app)).body.wrapped).toEqual({
        year: 2026,
        open: true,
        published: false,
        opened: 0,
      });
      await request(app)
        .post("/api/v1/admin/wrapped/publish")
        .set("Authorization", authHeader(ADMIN));
      expect((await glance(app)).body.wrapped.published).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("admin IGDB usage", () => {
  const today = new Date().toISOString().slice(0, 10);

  it("says how many requests went to IGDB today", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        igdbUsage: [{ day: today, requests: 12, failures: 1, last_request_at: null, last_failure_at: null, last_error: null }],
      },
    });

    const response = await request(app)
      .get("/api/v1/admin/games/igdb-usage")
      .set("Authorization", authHeader(ADMIN));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ todayRequests: 12, todayFailures: 1 });
    expect(response.body.days).toHaveLength(30);
  });
});

describe("admin patch notes", () => {
  const as = (app: Parameters<typeof request>[0]) => ({
    list: () => request(app).get("/api/v1/admin/patch-notes").set("Authorization", authHeader(ADMIN)),
    post: (path: string) =>
      request(app).post(`/api/v1/admin/patch-notes/${path}`).set("Authorization", authHeader(ADMIN)),
  });

  it("lists standing entries newest first, each named by its h1 and unsent", async () => {
    const { app } = buildTestApp({ seed: seed() });

    const response = await as(app).list();

    expect(response.status).toBe(200);
    expect(response.body.map((n: { title: string }) => n.title)).toEqual(["v1.1 Lists", "v1.0 Launch"]);
    expect(response.body[0]).toMatchObject({
      messageId: 41,
      link: "/community/thread/7#message-41",
      announcement: null,
    });
  });

  it("tells everyone once, with the release in the title and a link to the entry", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const sent = await as(app).post("41/announce");

    expect(sent.status).toBe(201);
    expect(sent.body.announcement).toMatchObject({ recipientCount: 3, tone: "update" });
    const copies = state.notifications.filter((n) => n.kind === "announcement");
    expect(copies).toHaveLength(3);
    expect(copies[0]!.data).toMatchObject({
      title: "New patch notes: v1.1 Lists",
      link: "/community/thread/7#message-41",
    });

    const again = await as(app).post("41/announce");
    expect(again.status).toBe(409);
    expect(state.notifications.filter((n) => n.kind === "announcement")).toHaveLength(3);

    const list = await as(app).list();
    expect(list.body[0].announcement).toMatchObject({ id: sent.body.announcement.id });
    expect(list.body[1].announcement).toBeNull();
  });

  it("is free to go out again once the announcement is taken back", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const { body } = await as(app).post("41/announce");

    await request(app)
      .post(`/api/v1/admin/announcements/${body.announcement.id}/retract`)
      .set("Authorization", authHeader(ADMIN));

    expect((await as(app).list()).body[0].announcement).toBeNull();
    expect((await as(app).post("41/announce")).status).toBe(201);
  });

  it("emails the entry itself when asked", async () => {
    const { app, email } = buildTestApp({ seed: seed() });

    const sent = await request(app)
      .post("/api/v1/admin/patch-notes/41/announce")
      .set("Authorization", authHeader(ADMIN))
      .send({ email: true });

    expect(sent.status).toBe(201);
    expect(sent.body.announcement.emailedAt).toEqual(expect.any(String));
    expect(email.broadcasts[0]).toMatchObject({ subject: "New patch notes: v1.1 Lists" });
    expect(email.broadcasts[0]!.html).toContain("Fixed things.");
    expect(email.broadcasts[0]!.html).toContain(
      "https://playrates.test/community/thread/7#message-41",
    );
  });

  it("emails a patch notes test to the admin alone", async () => {
    const { app, email } = buildTestApp({ seed: seed() });

    const response = await request(app)
      .post("/api/v1/admin/patch-notes/41/test")
      .set("Authorization", authHeader(ADMIN))
      .send({ email: true });

    expect(response.status).toBe(204);
    expect(email.sent).toHaveLength(1);
    expect(email.sent[0]).toMatchObject({
      to: `${ADMIN}@example.test`,
      subject: "New patch notes: v1.1 Lists",
    });
    expect(email.broadcasts).toHaveLength(0);
  });

  it("refuses anything but the email choice in a patch notes body", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .post("/api/v1/admin/patch-notes/41/announce")
      .set("Authorization", authHeader(ADMIN))
      .send({ email: "yes" });
    expect(response.status).toBe(422);
  });

  it("sends a test to the admin alone, and leaves the entry unsent", async () => {
    const { app, state } = buildTestApp({ seed: seed() });

    const response = await as(app).post("41/test");

    expect(response.status).toBe(204);
    const copies = state.notifications.filter((n) => n.kind === "announcement");
    expect(copies.map((n) => n.user_id)).toEqual([ADMIN]);
    expect(copies[0]!.data).toMatchObject({ test: true, title: "New patch notes: v1.1 Lists" });
    expect((await as(app).list()).body[0].announcement).toBeNull();
  });

  it.each([
    ["a deleted entry", "42"],
    ["a message outside the patch notes", "1"],
    ["one that does not exist", "999"],
  ])("will not announce %s", async (_what, id) => {
    const { app, state } = buildTestApp({ seed: seed() });

    expect((await as(app).post(`${id}/announce`)).status).toBe(404);
    expect((await as(app).post(`${id}/test`)).status).toBe(404);
    expect(state.notifications.some((n) => n.kind === "announcement")).toBe(false);
  });
});
