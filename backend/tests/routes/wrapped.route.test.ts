import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { wrappedVersion, type Wrapped } from "@playrates/shared";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildFriendship,
  buildGame,
  buildGameLog,
  buildPlatformSystem,
  buildProfile,
} from "../helpers/fixtures.js";
import type { GameLogRow } from "../../src/types/database.types.js";
import { wrappedPublishedKey } from "../../src/modules/wrapped/wrapped.ready.js";

const OPEN = "2026-12-12T12:00:00.000Z";
const URL_2026 = "/api/v1/users/devuser/wrapped/2026";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

const games = [1, 2, 3, 4, 5].map((id) =>
  buildGame({
    id,
    slug: `game-${id}`,
    title: `Game ${id}`,
    cover_url: null,
    box_art_url: `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co${id}.jpg`,
    has_sexual_content: id === 5,
  }),
);

/** devuser's 2026: three games, a fourth finished in 2019 and made this
 *  year, and an adult game. */
const logs: GameLogRow[] = [
  buildGameLog({
    id: 1,
    game_id: 1,
    rating: 9,
    hours_played: 10,
    start_date: "2026-03-01",
    finish_date: "2026-03-10",
  }),
  buildGameLog({
    id: 2,
    game_id: 2,
    played_status: "mastered",
    rating: 9,
    hours_played: 20,
    finish_date: "2026-11-02",
  }),
  buildGameLog({
    id: 3,
    game_id: 3,
    status: "playing",
    played_status: null,
    rating: 7,
    hours_played: 5,
    start_date: "2026-03-05",
    system_slug: "switch",
  }),
  buildGameLog({
    id: 4,
    game_id: 4,
    hours_played: 300,
    finish_date: "2019-01-01",
    created_at: "2026-06-01T00:00:00.000Z",
  }),
  buildGameLog({
    id: 5,
    game_id: 5,
    rating: 10,
    hours_played: 100,
    finish_date: "2026-05-01",
  }),
  buildGameLog({
    id: 6,
    user_id: USER_B,
    game_id: 1,
    status: "playing",
    played_status: null,
    rating: null,
    hours_played: 50,
    start_date: "2026-04-01",
  }),
];

const PUBLISHED = { [wrappedPublishedKey(2026)]: "2026-12-10T09:00:00.000Z" };

const seed = (overrides: object = {}) => ({
  ...baseSeed(),
  settings: PUBLISHED,
  wrappedShares: [
    { user_id: USER_A, year: 2026 },
    { user_id: USER_B, year: 2026 },
  ],
  games,
  platformSystems: [
    buildPlatformSystem(),
    buildPlatformSystem({
      slug: "switch",
      display_name: "Switch",
      platform_slug: "nintendo",
      sort_order: 20,
    }),
  ],
  gameGenres: [
    { game_id: 1, genre_slug: "action" },
    { game_id: 2, genre_slug: "action" },
    { game_id: 3, genre_slug: "indie" },
  ],
  gameLogs: logs,
  ...overrides,
});

const at = (iso: string) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
};

beforeEach(() => at(OPEN));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a member's Wrapped", () => {
  it("goes by the games logged this year for a member with none dated in it", async () => {
    const undated = [1, 2, 3].map((id) =>
      buildGameLog({
        id,
        game_id: id,
        hours_played: 100,
        start_date: null,
        finish_date: null,
        created_at: "2026-10-05T00:00:00.000Z",
      }),
    );
    const { app } = buildTestApp({
      seed: seed({
        gameLogs: [
          ...undated,
          buildGameLog({
            id: 4,
            game_id: 4,
            finish_date: "2019-01-01",
            created_at: "2026-10-05T00:00:00.000Z",
          }),
        ],
      }),
    });
    const res = await request(app).get(URL_2026);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      eligible: true,
      gamesLogged: 3,
      busiestMonth: null,
      hoursBeat: null,
    });
  });

  it("counts the undated beside the dated when too few are dated for one", async () => {
    const undated = { start_date: null, finish_date: null };
    const { app } = buildTestApp({
      seed: seed({
        gameLogs: [
          buildGameLog({
            id: 1,
            game_id: 1,
            status: "playing",
            start_date: "2026-12-14",
            finish_date: null,
          }),
          ...[2, 3, 4].map((id) =>
            buildGameLog({
              id,
              game_id: id,
              ...undated,
              created_at: "2026-10-05T00:00:00.000Z",
            }),
          ),
        ],
      }),
    });
    const res = await request(app).get(URL_2026);
    expect(res.body).toMatchObject({
      eligible: true,
      gamesLogged: 4,
      busiestMonth: null,
      firstStarted: { startedOn: "2026-12-14" },
    });
  });

  it("leaves out games logged this year but neither started nor finished in it", async () => {
    const { app } = buildTestApp({
      seed: seed({
        gameLogs: [
          ...logs,
          buildGameLog({
            id: 90,
            game_id: 6,
            hours_played: 2000,
            start_date: null,
            finish_date: null,
            created_at: "2026-06-01T00:00:00.000Z",
          }),
        ],
      }),
    });

    const res = await request(app).get(URL_2026);

    expect(res.body.gamesLogged).toBe(3);
    expect(res.body.longest.id).toBe(2);
  });

  it("counts the year's games by when they were played", async () => {
    const { app } = buildTestApp({ seed: seed() });

    const res = await request(app).get(URL_2026);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      username: "devuser",
      year: 2026,
      eligible: true,
      gamesLogged: 3,
      gamesFinished: 2,
      hoursPlayed: 35,
      months: [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      busiestMonth: 3,
      topRated: [
        {
          id: 2,
          title: "Game 2",
          coverUrl: games[1]!.box_art_url,
          artUrl: games[1]!.cover_url,
          rating: 9,
        },
        {
          id: 1,
          title: "Game 1",
          coverUrl: games[0]!.box_art_url,
          artUrl: games[0]!.cover_url,
          rating: 9,
        },
        {
          id: 3,
          title: "Game 3",
          coverUrl: games[2]!.box_art_url,
          artUrl: games[2]!.cover_url,
          rating: 7,
        },
      ],
      topPlatform: { slug: "steam", name: "Steam", games: 2 },
      topGenre: { slug: "action", name: "Action", games: 2 },
      longest: {
        id: 2,
        title: "Game 2",
        coverUrl: games[1]!.box_art_url,
        hours: 20,
      },
      firstFinished: {
        id: 1,
        title: "Game 1",
        coverUrl: games[0]!.box_art_url,
        startedOn: "2026-03-01",
        finishedOn: "2026-03-10",
      },
      lastFinished: {
        id: 2,
        title: "Game 2",
        coverUrl: games[1]!.box_art_url,
        startedOn: null,
        finishedOn: "2026-11-02",
      },
      // By start date in the year, finished or not.
      firstStarted: {
        id: 1,
        title: "Game 1",
        coverUrl: games[0]!.box_art_url,
        startedOn: "2026-03-01",
        finishedOn: null,
      },
      lastStarted: {
        id: 3,
        title: "Game 3",
        coverUrl: games[2]!.box_art_url,
        startedOn: "2026-03-05",
        finishedOn: null,
      },
      // Two members with hours is too few to compare with.
      hoursBeat: null,
      // Most hours first, each with what a slide picks its games by.
      played: [
        {
          id: 2,
          title: "Game 2",
          coverUrl: games[1]!.box_art_url,
          hours: 20,
          rating: 9,
          finished: true,
          months: [11],
          systems: ["steam"],
          genres: ["action"],
        },
        {
          id: 1,
          title: "Game 1",
          coverUrl: games[0]!.box_art_url,
          hours: 10,
          rating: 9,
          finished: true,
          months: [3],
          systems: ["steam"],
          genres: ["action"],
        },
        {
          id: 3,
          title: "Game 3",
          coverUrl: games[2]!.box_art_url,
          hours: 5,
          rating: 7,
          finished: false,
          months: [3],
          systems: ["switch"],
          genres: ["indie"],
        },
      ],
    } satisfies Wrapped);
  });

  it("counts adult games only for a viewer who chose to see them", async () => {
    const { app } = buildTestApp({
      seed: seed({
        profiles: [
          buildProfile({
            show_sexual_content: true,
            adult_confirmed_at: "2026-01-01T00:00:00.000Z",
          }),
          buildProfile({ id: USER_B, username: "frienduser" }),
        ],
      }),
    });

    const own = await request(app)
      .get(URL_2026)
      .set("Authorization", authHeader(USER_A));
    const other = await request(app)
      .get(URL_2026)
      .set("Authorization", authHeader(USER_B));

    expect(own.body.gamesLogged).toBe(4);
    expect(own.body.topRated[0].title).toBe("Game 5");
    expect(other.body.gamesLogged).toBe(3);
    expect(JSON.stringify(other.body)).not.toContain("Game 5");
  });

  it("says how many members played fewer hours once enough have played", async () => {
    const crowd = Array.from({ length: 60 }, (_, i) =>
      buildGameLog({
        id: 100 + i,
        user_id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        game_id: 1,
        hours_played: 1,
        start_date: "2026-02-01",
      }),
    );
    const { app } = buildTestApp({
      seed: seed({ gameLogs: [...logs, ...crowd] }),
    });

    const res = await request(app).get(URL_2026);

    // 60 of the 62 members with hours played fewer than devuser's 35.
    expect(res.body.hoursBeat).toBe(96);
  });

  it("keeps only the counts for a year too thin to tell", async () => {
    const { app } = buildTestApp({
      seed: seed({ gameLogs: logs.filter((l) => l.id === 1 || l.id === 3) }),
    });

    const res = await request(app).get(URL_2026);

    expect(res.body).toMatchObject({
      eligible: false,
      gamesLogged: 2,
      gamesFinished: 1,
      hoursPlayed: 15,
      busiestMonth: null,
      topRated: [],
      topPlatform: null,
      topGenre: null,
      longest: null,
      firstFinished: null,
      lastFinished: null,
      hoursBeat: null,
    });
  });

  it("answers for a year with nothing in it", async () => {
    const { app } = buildTestApp({ seed: seed({ gameLogs: [] }) });

    const res = await request(app).get(URL_2026);

    expect(res.body).toMatchObject({
      eligible: false,
      gamesLogged: 0,
      hoursPlayed: 0,
      months: Array(12).fill(0),
    });
  });

  it("isn't there before its year opens, nor for a year to come", async () => {
    const { app } = buildTestApp({ seed: seed() });

    at("2026-12-09T23:59:59.000Z");
    expect((await request(app).get(URL_2026)).status).toBe(404);

    at(OPEN);
    expect(
      (await request(app).get("/api/v1/users/devuser/wrapped/2027")).status,
    ).toBe(404);
    expect(
      (await request(app).get("/api/v1/users/devuser/wrapped/2025")).status,
    ).toBe(422);
  });

  it("stays at its address after the window closes", async () => {
    const { app } = buildTestApp({ seed: seed() });
    at("2027-03-01T00:00:00.000Z");

    expect((await request(app).get(URL_2026)).status).toBe(200);
  });

  it("404s someone who isn't there", async () => {
    const { app } = buildTestApp({ seed: seed() });

    expect(
      (await request(app).get("/api/v1/users/nobody/wrapped/2026")).status,
    ).toBe(404);
  });

  it("refuses a private profile, even to a friend", async () => {
    const { app } = buildTestApp({
      seed: seed({
        profiles: [
          buildProfile({ profile_visibility: "private" }),
          buildProfile({ id: USER_B, username: "frienduser" }),
        ],
        friendships: [buildFriendship({ status: "accepted" })],
      }),
    });

    const signedOut = await request(app).get(URL_2026);
    const friend = await request(app)
      .get(URL_2026)
      .set("Authorization", authHeader(USER_B));
    const owner = await request(app)
      .get(URL_2026)
      .set("Authorization", authHeader(USER_A));

    expect(signedOut.status).toBe(403);
    expect(signedOut.body.error.code).toBe("profile_private");
    expect(friend.status).toBe(403);
    expect(owner.status).toBe(200);
  });

  it("shows a friends-only profile to a friend and no one else", async () => {
    const { app } = buildTestApp({
      seed: seed({
        profiles: [
          buildProfile({ profile_visibility: "friends" }),
          buildProfile({ id: USER_B, username: "frienduser" }),
        ],
        friendships: [buildFriendship({ status: "accepted" })],
      }),
    });

    expect(
      (
        await request(app)
          .get(URL_2026)
          .set("Authorization", authHeader(USER_B))
      ).status,
    ).toBe(200);
    expect((await request(app).get(URL_2026)).status).toBe(403);
  });

  it("is missing to someone blocked", async () => {
    const { app } = buildTestApp({
      seed: seed({
        blocks: [{ blocker_id: USER_A, blocked_id: USER_B, created_at: OPEN }],
      }),
    });

    expect(
      (
        await request(app)
          .get(URL_2026)
          .set("Authorization", authHeader(USER_B))
      ).status,
    ).toBe(404);
  });
});

describe("the Wrapped picture", () => {
  const jpeg = () =>
    sharp({
      create: { width: 4, height: 6, channels: 3, background: "#884422" },
    })
      .jpeg()
      .toBuffer();

  // Draws two pictures, which can outlast the default timeout in a full run.
  it("draws a public, eligible year as a story and a preview", async () => {
    const cover = await jpeg();
    const fetched: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        fetched.push(url);
        return url.includes("co1")
          ? new Response(cover, { headers: { "content-type": "image/jpeg" } })
          : new Response("gone", { status: 404 });
      }),
    );
    const { app } = buildTestApp({ seed: seed() });
    const { body } = await request(app).get(URL_2026);

    // A made-up version is sent on to the real one rather than drawn.
    const stale = await request(app).get(
      "/api/v1/wrapped/devuser/2026/image.png?v=1",
    );
    expect(stale.status).toBe(302);
    // The adult game is left out of the picture as it is for a stranger.
    expect(stale.headers.location).toContain(`v=${wrappedVersion(body)}`);

    const res = await request(app).get(stale.headers.location!).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
    // Not for good, as its owner may stop sharing it.
    expect(res.headers["cache-control"]).toContain("max-age=300");
    expect(res.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect((res.body as Buffer).subarray(0, 4)).toEqual(PNG);
    expect(fetched).toContain(
      "https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg",
    );
    expect(fetched.some((url) => url.includes("co5"))).toBe(false);
    const story = await sharp(res.body as Buffer).metadata();
    expect([story.width, story.height]).toEqual([1080, 1920]);

    const wide = await request(app)
      .get("/api/v1/wrapped/devuser/2026/image.png?layout=wide")
      .buffer(true);
    expect(wide.headers["cache-control"]).not.toContain("immutable");
    const size = await sharp(wide.body as Buffer).metadata();
    expect([size.width, size.height]).toEqual([1200, 630]);
    // The story is a 1080x1920 ground of art and grain: alone it takes a
    // few seconds, beside the whole suite under coverage over twenty.
  }, 60_000);

  it("draws a year with nothing rated or timed, in the owner's theme", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    const { app } = buildTestApp({
      seed: seed({
        profiles: [
          buildProfile({
            card_theme: "retro",
            avatar_url: "https://example.test/me.png",
          }),
        ],
        gameLogs: [1, 2, 3].map((id) =>
          buildGameLog({
            id,
            game_id: id,
            status: "backlog",
            played_status: null,
            rating: null,
            hours_played: null,
            system_slug: null,
            start_date: "2026-07-01",
          }),
        ),
        gameGenres: [],
      }),
    });

    for (const layout of ["story", "wide"]) {
      const res = await request(app)
        .get(`/api/v1/wrapped/devuser/2026/image.png?layout=${layout}`)
        .buffer(true);
      expect(res.status, layout).toBe(200);
      expect((res.body as Buffer).subarray(0, 4)).toEqual(PNG);
    }
  }, 20_000);

  it("isn't drawn for a profile that isn't public", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const { app } = buildTestApp({
      seed: seed({
        profiles: [buildProfile({ profile_visibility: "friends" })],
      }),
    });

    expect(
      (await request(app).get("/api/v1/wrapped/devuser/2026/image.png")).status,
    ).toBe(404);
  });

  it("isn't drawn for a year too thin to tell, or one not open", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const { app } = buildTestApp({
      seed: seed({ gameLogs: logs.filter((l) => l.id === 1) }),
    });

    expect(
      (await request(app).get("/api/v1/wrapped/devuser/2026/image.png")).status,
    ).toBe(404);
    expect(
      (await request(app).get("/api/v1/wrapped/devuser/2027/image.png")).status,
    ).toBe(404);
    expect(
      (await request(app).get("/api/v1/wrapped/nobody/2026/image.png")).status,
    ).toBe(404);
  });
});

describe("before it's published", () => {
  const unpublished = (admin = false) =>
    buildTestApp({
      seed: seed({
        settings: {},
        profiles: [
          buildProfile(),
          buildProfile({ id: USER_B, username: "frienduser", is_admin: admin }),
        ],
      }),
    }).app;

  it("isn't there for anyone, the member themself included", async () => {
    const app = unpublished();
    expect((await request(app).get(URL_2026)).status).toBe(404);
    expect(
      (
        await request(app)
          .get(URL_2026)
          .set("Authorization", authHeader(USER_A))
      ).status,
    ).toBe(404);
  });

  it("is there for an admin to look over, as its owner's switch allows", async () => {
    const app = unpublished(true);
    const own = await request(app)
      .get("/api/v1/users/frienduser/wrapped/2026")
      .set("Authorization", authHeader(USER_B));
    expect(own.status).toBe(200);
    const other = await request(app)
      .get(URL_2026)
      .set("Authorization", authHeader(USER_B));
    expect(other.status).toBe(200);
  });

  it("draws no picture for a member or a visitor, and previews no link", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const app = unpublished(true);
    const picture = "/api/v1/wrapped/devuser/2026/image.png";
    expect((await request(app).get(picture)).status).toBe(404);
    expect(
      (await request(app).get(picture).set("Authorization", authHeader(USER_A)))
        .status,
    ).toBe(404);
    expect((await request(app).get("/user/devuser/wrapped/2026")).status).toBe(
      404,
    );
  });
});

describe("an admin's picture before it's published", () => {
  const drawFor = (visibility: "everyone" | "friends") =>
    request(
      buildTestApp({
        seed: seed({
          settings: {},
          profiles: [
            buildProfile({ profile_visibility: visibility, is_admin: true }),
          ],
        }),
      }).app,
    )
      .get("/api/v1/wrapped/devuser/2026/image.png?v=1")
      .set("Authorization", authHeader(USER_A))
      .buffer(true);

  it("is drawn, and kept by no cache", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    const res = await drawFor("everyone");
    expect(res.status).toBe(200);
    expect((res.body as Buffer).subarray(0, 4)).toEqual(PNG);
    expect(res.headers["cache-control"]).toBe("private, no-store");
  }, 20_000);

  it("is still not drawn for a profile that isn't public", async () => {
    expect((await drawFor("friends")).status).toBe(404);
  });
});

describe("its page's head", () => {
  it("previews a public year with its picture and figures, unindexed", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const { body } = await request(app).get(URL_2026);

    const page = await request(app).get("/user/devuser/wrapped/2026");

    expect(page.status).toBe(200);
    expect(page.text).toContain(
      "<title>devuser’s PlayRates Wrapped 2026 / PlayRates</title>",
    );
    expect(page.text).toContain(
      "devuser’s PlayRates Wrapped 2026: 3 games played, 2 games finished and 35 hours.",
    );
    expect(page.text).toContain('<meta name="robots" content="noindex" />');
    expect(page.text).toContain(
      `/api/v1/wrapped/devuser/2026/image.jpg?layout=wide&amp;v=${wrappedVersion(body)}`,
    );
    expect(page.text).toContain('content="summary_large_image"');
  });

  it("says nothing of a year behind a profile that isn't public", async () => {
    const { app } = buildTestApp({
      seed: seed({
        profiles: [buildProfile({ profile_visibility: "friends" })],
      }),
    });

    const page = await request(app).get("/user/devuser/wrapped/2026");

    expect(page.status).toBe(200);
    expect(page.text).toContain("devuser’s PlayRates Wrapped 2026.");
    expect(page.text).not.toContain("35 hours");
    expect(page.text).toContain("og-default.jpg");
    expect(page.text).toContain('<meta name="robots" content="noindex" />');
  });

  it("404s someone who isn't there, or a year not open", async () => {
    const { app } = buildTestApp({ seed: seed() });

    for (const path of [
      "/user/nobody/wrapped/2026",
      "/user/devuser/wrapped/2027",
      "/user/devuser/wrapped/abc",
    ]) {
      expect((await request(app).get(path)).status, path).toBe(404);
    }
  });
});

describe("sharing it", () => {
  const app = (over: Parameters<typeof seed>[0] = {}) =>
    buildTestApp({
      seed: seed({
        wrappedShares: [],
        friendships: [buildFriendship({ status: "accepted" })],
        ...over,
      }),
    }).app;
  type App = ReturnType<typeof app>;
  const get = (to: App, path = URL_2026, as?: string) => {
    const req = request(to).get(path);
    return as ? req.set("Authorization", authHeader(as)) : req;
  };
  const share = (to: App, shared: unknown, as?: string, year = 2026) => {
    const req = request(to).put(`/api/v1/me/wrapped/${year}/sharing`);
    return (as ? req.set("Authorization", authHeader(as)) : req).send({
      shared,
    });
  };

  it("is its owner's alone until they turn it on, friends included", async () => {
    const to = app();
    const own = await get(to, URL_2026, USER_A);
    expect(own.status).toBe(200);
    expect(own.body.shared).toBe(false);
    for (const viewer of [undefined, USER_B]) {
      const refused = await get(to, URL_2026, viewer);
      expect(refused.status).toBe(403);
      expect(refused.body.error.code).toBe("wrapped_private");
      expect(JSON.stringify(refused.body)).not.toContain("Game 1");
    }
  });

  it("opens to others once it's on, and closes again", async () => {
    const to = app();
    expect((await share(to, true, USER_A)).body).toEqual({ shared: true });
    const seen = await get(to);
    expect(seen.status).toBe(200);
    // Whether it's shared is its owner's business.
    expect(seen.body).not.toHaveProperty("shared");
    expect((await get(to, URL_2026, USER_A)).body.shared).toBe(true);

    await share(to, false, USER_A);
    expect((await get(to)).status).toBe(403);
  });

  it("still goes by the profile once it's shared", async () => {
    const to = app({
      profiles: [
        buildProfile({ profile_visibility: "friends" }),
        buildProfile({ id: USER_B, username: "frienduser" }),
      ],
    });
    await share(to, true, USER_A);
    expect((await get(to, URL_2026, USER_B)).status).toBe(200);
    expect((await get(to)).body.error.code).toBe("profile_private");
  });

  it("shares only your own, signed in, for a year that's out", async () => {
    const to = app();
    expect((await share(to, true)).status).toBe(401);
    await share(to, true, USER_B);
    expect((await get(to)).status).toBe(403);
    expect((await share(to, true, USER_A, 2027)).status).toBe(404);
    expect((await share(to, "yes", USER_A)).status).toBe(422);
    expect((await share(app({ settings: {} }), true, USER_A)).status).toBe(404);
  });

  it("draws its picture for nobody but its owner, kept by no cache, and previews nothing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    const to = app();
    const picture = "/api/v1/wrapped/devuser/2026/image.png?layout=wide";
    expect((await get(to, picture)).status).toBe(404);
    expect((await get(to, picture, USER_B)).status).toBe(404);
    const own = await get(to, picture, USER_A);
    expect(own.status).toBe(200);
    expect(own.headers["cache-control"]).toBe("private, no-store");

    const page = await get(to, "/user/devuser/wrapped/2026");
    expect(page.text).toContain("og-default.jpg");
    expect(page.text).not.toContain("35 hours");
  }, 20_000);
});
