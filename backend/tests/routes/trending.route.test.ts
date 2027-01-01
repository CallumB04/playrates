import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { buildTestApp } from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildExternalGame,
  buildGame,
  buildGameLog,
  buildProfile,
} from "../helpers/fixtures.js";
import {
  nullGamesProvider,
  type GamesProvider,
} from "../../src/providers/games/GamesProvider.js";

const provider = (igdbIds: number[]): GamesProvider => ({
  ...nullGamesProvider,
  name: "stub",
  isConfigured: true,
  trendingIds: vi.fn(async () => igdbIds),
});

const seed = () => ({
  ...baseSeed(),
  games: [
    buildGame({ id: 1, title: "Old flag", igdb_id: 10, is_trending: true }),
    buildGame({ id: 2, title: "Second", igdb_id: 20, is_trending: false, log_count: 50 }),
    buildGame({ id: 3, title: "First", igdb_id: 30, is_trending: false }),
    buildGame({ id: 4, title: "Adult", igdb_id: 40, is_trending: false, has_sexual_content: true }),
  ],
  gamePlatforms: [],
});

const run = (
  app: Parameters<typeof request>[0],
  secret = "test-cron-secret",
  job = "trending",
) =>
  request(app)
    .get(`/api/v1/cron/${job}`)
    .set("Authorization", `Bearer ${secret}`);

describe("trending from IGDB", () => {
  it("makes IGDB's trending games the trending set, in its order", async () => {
    // 99 isn't in the catalogue; 40 is adult.
    const { app, state } = buildTestApp({
      seed: seed(),
      provider: provider([30, 99, 40, 20]),
    });

    const response = await run(app);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ trending: 2 });
    expect(
      state.games.filter((g) => g.is_trending).map((g) => g.title),
    ).toEqual(["Second", "First"]);

    const rail = await request(app).get("/api/v1/games?trending=true&limit=12");
    // IGDB's order, not the logged one Second would win.
    expect(rail.body.data.slice(0, 2).map((g: { title: string }) => g.title)).toEqual([
      "First",
      "Second",
    ]);
  });

  it("keeps the set it has when IGDB names nothing in the catalogue", async () => {
    const { app, state } = buildTestApp({ seed: seed(), provider: provider([99]) });

    await run(app);

    expect(state.games.find((g) => g.id === 1)!.is_trending).toBe(true);
  });

  it("is not there without Vercel's secret", async () => {
    const { app } = buildTestApp({ seed: seed(), provider: provider([30]) });

    expect((await run(app, "wrong")).status).toBe(404);
    expect((await request(app).get("/api/v1/cron/trending")).status).toBe(404);
  });
});

describe("when a job fails", () => {
  const ADMIN = "33333333-3333-3333-3333-333333333333";

  it("says which part, emails no admin, and still runs the rest", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const base = seed();
    const { app, email } = buildTestApp({
      seed: {
        ...base,
        games: [
          buildGame({
            id: 1,
            title: "Out Today",
            igdb_id: 10,
            release_date: today,
            synced_at: "2020-01-01T00:00:00.000Z",
          }),
        ],
        gameLogs: [buildGameLog({ game_id: 1, status: "wishlist" })],
        profiles: [
          ...base.profiles,
          buildProfile({ id: ADMIN, username: "admin", is_admin: true }),
        ],
      },
      provider: {
        ...provider([]),
        getByIds: vi.fn(async () => {
          throw new Error("IGDB timed out");
        }),
      },
    });

    const response = await run(app, undefined, "releases");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      switch2: 0,
      wishlist: { sent: 1 },
      failed: ["Upcoming release dates"],
    });
    expect(email.sent.some((m) => m.subject.startsWith("PlayRates alert"))).toBe(false);
  });
});

describe("the tidy-up and news audience jobs", () => {
  it("clears old logs, and keeps the day's database size", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    expect((await run(app, undefined, "tidy")).body).toEqual({
      pruned: {
        serverErrors: 0,
        clientErrors: 0,
        gameEvents: 0,
        emailMessages: 0,
        notifications: 0,
      },
      totals: 0,
      databaseBytes: state.databaseBytes,
    });
    expect(state.databaseSizes).toHaveLength(1);
  });

  it("brings Resend's list into line with who wants news", async () => {
    const { app, email } = buildTestApp({ seed: seed() });
    const response = await run(app, undefined, "audience");
    expect(response.body.audience).toMatchObject({ pending: 0, removed: 0 });
    expect(response.body.audience.upserted).toBe(email.contacts.size);
    expect(email.contacts.size).toBeGreaterThan(0);

    const again = await run(app, undefined, "audience");
    expect(again.body.audience).toMatchObject({ upserted: 0, pending: 0 });
  });
});

describe("times to beat from IGDB", () => {
  const timesSeed = () => ({
    ...seed(),
    games: [
      buildGame({ id: 1, title: "Long", igdb_id: 10, is_trending: false }),
      buildGame({ id: 2, title: "Short", igdb_id: 20, is_trending: false }),
      buildGame({ id: 3, title: "Lone", igdb_id: 30, is_trending: false }),
      buildGame({ id: 4, title: "Unknown", igdb_id: 40, is_trending: false }),
      buildGame({ id: 5, title: "Endless", igdb_id: 50, is_trending: false }),
      buildGame({
        id: 6,
        title: "Not out",
        igdb_id: 60,
        is_trending: false,
        release_date: "2999-01-01",
      }),
    ],
  });
  const withTimes = (): GamesProvider => ({
    ...provider([]),
    allTimesToBeat: vi.fn(async () => [
      {
        externalId: 10,
        hastily: 36_000,
        normally: 72_000,
        completely: 0,
        count: 9,
      },
      {
        externalId: 20,
        hastily: 3_600,
        normally: 7_200,
        completely: 18_000,
        count: 5,
      },
      // One person's answer is shown, but not sorted by.
      {
        externalId: 30,
        hastily: null,
        normally: 1_800,
        completely: null,
        count: 1,
      },
      { externalId: 99, hastily: 60, normally: 60, completely: 60, count: 50 },
      // An endless game's "time", and a game nobody can have finished yet.
      {
        externalId: 50,
        hastily: 3_600,
        normally: 3_600_000,
        completely: null,
        count: 40,
      },
      {
        externalId: 60,
        hastily: 3_600,
        normally: 7_200,
        completely: null,
        count: 40,
      },
    ]),
  });

  it("writes them in their daily job, and says how many changed", async () => {
    const { app, state } = buildTestApp({
      seed: timesSeed(),
      provider: withTimes(),
    });

    const response = await run(app, undefined, "times-to-beat");

    // Endless keeps its rushed time; Not out gets nothing.
    expect(response.body).toMatchObject({ timesToBeat: 4 });
    expect(state.games.find((g) => g.id === 2)).toMatchObject({
      time_to_beat_normally: 7_200,
      time_to_beat_completely: 18_000,
      time_to_beat_sort: 7_200,
    });
    expect((await run(app, undefined, "times-to-beat")).body).toMatchObject({ timesToBeat: 0 });
  });

  it("hands a game's times out in hours, with a zero as no time", async () => {
    const { app } = buildTestApp({ seed: timesSeed(), provider: withTimes() });
    await run(app, undefined, "times-to-beat");

    const game = await request(app).get("/api/v1/games/1");

    expect(game.body.timeToBeat).toEqual({
      hastily: 10,
      normally: 20,
      completely: null,
      count: 9,
    });
    const unknown = await request(app).get("/api/v1/games/4");
    expect(unknown.body.timeToBeat).toBeNull();
  });

  it("sorts the library by them, leaving out games without a settled time", async () => {
    const { app } = buildTestApp({ seed: timesSeed(), provider: withTimes() });
    await run(app, undefined, "times-to-beat");

    const titles = async (sort: string) =>
      (await request(app).get(`/api/v1/games?sort=${sort}`)).body.data.map(
        (g: { title: string }) => g.title,
      );

    expect(await titles("shortest")).toEqual(["Short", "Long"]);
    expect(await titles("longest")).toEqual(["Long", "Short"]);
  });

  it("sorts the library by the main story, or with extras where that's all there is", async () => {
    const times = (hastily: number | null, normally: number) => ({
      hastily,
      normally,
      completely: null,
      count: 3,
    });
    const { app } = buildTestApp({
      seed: timesSeed(),
      provider: {
        ...provider([]),
        allTimesToBeat: async () => [
          { externalId: 10, ...times(36_000, 39_600) },
          { externalId: 20, ...times(7_200, 180_000) },
          { externalId: 30, ...times(null, 18_000) },
        ],
      },
    });
    await run(app, undefined, "times-to-beat");

    const response = await request(app).get("/api/v1/games?sort=shortest");
    expect(response.body.data.map((g: { title: string }) => g.title)).toEqual([
      "Short",
      "Lone",
      "Long",
    ]);
  });

  describe("when a game is first opened", () => {
    const opening = (
      timesToBeatOf: GamesProvider["timesToBeatOf"],
    ): GamesProvider => ({
      ...provider([]),
      timesToBeatOf: vi.fn(timesToBeatOf),
    });

    it("fills in the times the daily job hasn't reached yet", async () => {
      const igdb = opening(async () => [
        {
          externalId: 20,
          hastily: 3_600,
          normally: 7_200,
          completely: null,
          count: 5,
        },
      ]);
      const { app } = buildTestApp({ seed: timesSeed(), provider: igdb });

      const times = await request(app).get("/api/v1/games/2/time-to-beat");

      expect(times.body.timeToBeat).toMatchObject({ hastily: 1, normally: 2 });
      expect(igdb.timesToBeatOf).toHaveBeenCalledWith([20]);
      const game = await request(app).get("/api/v1/games/2");
      expect(game.body.timeToBeat).toMatchObject({ hastily: 1 });
      expect(game.body.timeToBeatPending).toBeUndefined();
    });

    it("answers with the game at once, saying its times are pending", async () => {
      const igdb = opening(() => new Promise(() => {}));
      const { app } = buildTestApp({ seed: timesSeed(), provider: igdb });

      const game = await request(app).get("/api/v1/games/2");

      expect(game.body).toMatchObject({
        timeToBeat: null,
        timeToBeatPending: true,
      });
      expect(igdb.timesToBeatOf).not.toHaveBeenCalled();
    });

    it("keeps an adult game's times from whoever can't see the game", async () => {
      const igdb = opening(async () => []);
      const seed = timesSeed();
      seed.games.find((g) => g.id === 2)!.has_sexual_content = true;
      const { app } = buildTestApp({ seed, provider: igdb });

      const times = await request(app).get("/api/v1/games/2/time-to-beat");

      expect(times.status).toBe(404);
      expect(igdb.timesToBeatOf).not.toHaveBeenCalled();
    });

    it("asks once about a game IGDB has nothing for, not on every visit", async () => {
      const igdb = opening(async () => []);
      const { app } = buildTestApp({ seed: timesSeed(), provider: igdb });

      await request(app).get("/api/v1/games/4/time-to-beat");
      const again = await request(app).get("/api/v1/games/4/time-to-beat");

      expect(again.body.timeToBeat).toBeNull();
      expect(igdb.timesToBeatOf).toHaveBeenCalledOnce();
    });

    it("doesn't ask about a game that isn't out yet", async () => {
      const igdb = opening(async () => []);
      const { app } = buildTestApp({ seed: timesSeed(), provider: igdb });

      const game = await request(app).get("/api/v1/games/6");
      await request(app).get("/api/v1/games/6/time-to-beat");

      expect(game.body.timeToBeatPending).toBeUndefined();
      expect(igdb.timesToBeatOf).not.toHaveBeenCalled();
    });

    it("has none to show when IGDB is down, and asks again next time", async () => {
      const igdb = opening(async () => {
        throw new Error("IGDB is down");
      });
      const { app } = buildTestApp({ seed: timesSeed(), provider: igdb });

      const times = await request(app).get("/api/v1/games/2/time-to-beat");
      await request(app).get("/api/v1/games/2/time-to-beat");

      expect(times.status).toBe(200);
      expect(times.body.timeToBeat).toBeNull();
      expect(igdb.timesToBeatOf).toHaveBeenCalledTimes(2);
    });
  });
});

describe("games new to Switch 2", () => {
  it("adds the console to a game already here, and writes no other", async () => {
    const at = (id: number, systemSlugs: string[]) => ({
      ...buildExternalGame(id, `Game ${id}`),
      platformSlugs: ["nintendo-switch"],
      systemSlugs,
    });
    const getByIds = vi.fn(async (ids: number[]) =>
      ids.map((id) => at(id, ["nintendo-switch", "nintendo-switch-2"])),
    );
    const { app, repos } = buildTestApp({
      seed: { ...seed(), games: [] },
      provider: {
        ...provider([]),
        getByIds,
        // 30 isn't in the catalogue, and isn't brought in by this.
        onSwitch2Since: vi.fn(async () => [10, 20, 30]),
      },
    });
    await repos.games.upsertMany([
      at(10, ["nintendo-switch"]),
      at(20, ["nintendo-switch-2"]),
    ]);

    const response = await run(app, undefined, "releases");

    expect(response.body).toMatchObject({ switch2: 1 });
    expect(getByIds).toHaveBeenLastCalledWith([10]);
    const [game] = await repos.games.listByIgdbIds([10], true);
    expect(JSON.stringify(game)).toContain("nintendo-switch-2");
  });
});

describe("upcoming release dates", () => {
  const LONG_AGO = "2020-01-01T00:00:00.000Z";

  /* A game imported as "2027" kept IGDB's 31 December for good, and was
     wished-for as out that day. */
  it("reads upcoming games from IGDB again, so a date firms up", async () => {
    const getByIds = vi.fn(async (ids: number[]) =>
      ids.map((id) => ({
        ...buildExternalGame(id, id === 70 ? "Coming" : `Game ${id}`),
        releaseDate: "2999-11-06",
        releasePrecision: "day" as const,
      })),
    );
    const { app, state } = buildTestApp({
      seed: {
        ...seed(),
        games: [
          buildGame({
            id: 7,
            title: "Coming",
            igdb_id: 70,
            release_date: "2999-12-31",
            release_precision: "year",
            synced_at: LONG_AGO,
          }),
          buildGame({ id: 8, title: "Old", igdb_id: 80, synced_at: LONG_AGO }),
          buildGame({
            id: 9,
            title: "Fresh",
            igdb_id: 90,
            release_date: "2999-01-01",
          }),
        ],
      },
      provider: { ...provider([]), getByIds },
    });

    const response = await run(app, undefined, "releases");

    expect(response.body).toMatchObject({ releases: 1 });
    // Not one out years ago, nor one read from IGDB just now.
    expect(getByIds).toHaveBeenCalledWith([70]);
    const coming = state.games.find((g) => g.id === 7)!;
    expect(coming.release_date).toBe("2999-11-06");
    expect(coming.release_precision).toBe("day");
  });

  /* Two hundred games a day were written whether or not IGDB had anything
     new, and the old copies were most of what grew the database. */
  it("writes only the games IGDB has something new about", async () => {
    const same = buildExternalGame(70, "Same");
    const moved = buildExternalGame(80, "Moved");
    const getByIds = vi.fn(async () => [
      same,
      { ...moved, releaseDate: "2999-11-06" },
    ]);
    const { app, state, repos } = buildTestApp({
      seed: { ...seed(), games: [] },
      provider: { ...provider([]), getByIds },
    });
    await repos.games.upsertMany([
      { ...same, releaseDate: "2999-01-01" },
      { ...moved, releaseDate: "2999-01-01" },
    ]);
    same.releaseDate = "2999-01-01";
    for (const g of state.games) g.synced_at = LONG_AGO;

    const response = await run(app, undefined, "releases");

    expect(response.body).toMatchObject({ releases: 2, changed: 1 });
    expect(state.games.map((g) => [g.title, g.synced_at === LONG_AGO])).toEqual(
      [
        ["Same", true],
        ["Moved", false],
      ],
    );
    // Read just now, so neither is asked for again tomorrow.
    await run(app, undefined, "releases");
    expect(getByIds).toHaveBeenCalledTimes(1);
  });
});
