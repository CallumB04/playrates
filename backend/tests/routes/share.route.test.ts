import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { buildTestApp, USER_A, USER_B } from "../helpers/buildTestApp.js";
import type { ListRow } from "../helpers/inMemoryLists.js";
import {
  baseSeed,
  buildGame,
  buildGameLog,
  buildProfile,
  buildReview,
} from "../helpers/fixtures.js";

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

const list = (overrides: Partial<ListRow> = {}): ListRow => ({
  id: 1,
  user_id: USER_A,
  name: "Best of",
  description: "",
  visibility: "everyone",
  colour: null,
  ranked: true,
  kind: "ranked" as const,
  cover_game_ids: [],
  created_at: "2026-10-01T00:00:00.000Z",
  updated_at: "2026-10-02T00:00:00.000Z",
  ...overrides,
});

const setup = (overrides: object = {}) =>
  buildTestApp({
    seed: {
      ...baseSeed(),
      games: [
        buildGame({ id: 1, avg_rating: 8, rating_count: 3 }),
        buildGame({ id: 2, title: "Adult", has_sexual_content: true }),
      ],
      gameLogs: [buildGameLog({ id: 1, status: "playing" })],
      reviews: [buildReview({ id: 1 })],
      gameLists: [list()],
      gameListItems: [
        {
          list_id: 1,
          game_id: 1,
          position: 1,
          added_at: "2026-10-01T00:00:00.000Z",
        },
      ],
      ...overrides,
    },
  }).app;

const fetched: string[] = [];
const offline = () => {
  fetched.length = 0;
  // Nothing to fetch: every card still draws, on plain ink.
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      fetched.push(url);
      return new Response("gone", { status: 404 });
    }),
  );
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const card = async (app: ReturnType<typeof setup>, path: string) => {
  const res = await request(app).get(`/api/v1/share/${path}`).buffer(true);
  return res;
};

describe("a link's card", () => {
  it("draws a game's card as a JPEG, sent on from a made-up version first", async () => {
    offline();
    const app = setup();

    const stale = await card(app, "game/1.jpg?v=1");
    expect(stale.status).toBe(302);
    expect(stale.headers.location).toMatch(/\?v=[0-9a-f]{12}$/);

    const res = await request(app).get(stale.headers.location!).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/jpeg");
    expect(res.headers["cache-control"]).toContain("immutable");
    expect(res.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect((res.body as Buffer).subarray(0, 3)).toEqual(JPEG);
    const { width, height } = await sharp(res.body as Buffer).metadata();
    expect([width, height]).toEqual([1200, 630]);
    // The wide art behind it, at the size it fills.
    expect(fetched).toContain("https://example.test/cover.jpg");
  }, 20_000);

  it("keeps an unversioned card for minutes, not for good", async () => {
    offline();
    const res = await card(setup(), "game/1.jpg");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).not.toContain("immutable");
  }, 20_000);

  it("has none for an adult game, or one that isn't there", async () => {
    offline();
    const app = setup();
    expect((await card(app, "game/2.jpg")).status).toBe(404);
    expect((await card(app, "game/99.jpg")).status).toBe(404);
  });

  it("draws a public review by someone anyone may see", async () => {
    offline();
    const res = await card(setup(), "review/1.jpg");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/jpeg");
  }, 20_000);

  it("draws no review that's private, or whose author isn't open to all", async () => {
    offline();
    expect(
      (
        await card(
          setup({ reviews: [buildReview({ id: 1, is_public: false })] }),
          "review/1.jpg",
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await card(
          setup({
            profiles: [
              buildProfile({ profile_visibility: "friends" }),
              buildProfile({ id: USER_B, username: "frienduser" }),
            ],
          }),
          "review/1.jpg",
        )
      ).status,
    ).toBe(404);
  });

  it("draws a public profile, and no other", async () => {
    offline();
    expect((await card(setup(), "profile/devuser.jpg")).status).toBe(200);
    const closed = setup({
      profiles: [
        buildProfile({ profile_visibility: "private" }),
        buildProfile({ id: USER_B, username: "frienduser" }),
      ],
    });
    expect((await card(closed, "profile/devuser.jpg")).status).toBe(404);
    expect((await card(closed, "profile/nobody.jpg")).status).toBe(404);
  }, 20_000);

  it("draws a list anyone may see, and not one kept to friends", async () => {
    offline();
    expect((await card(setup(), "list/1.jpg")).status).toBe(200);
    expect(
      (
        await card(
          setup({ gameLists: [list({ visibility: "friends" })] }),
          "list/1.jpg",
        )
      ).status,
    ).toBe(404);
  }, 20_000);

  it("has no wall for a hub with too few covers, or no such hub", async () => {
    offline();
    const app = setup();
    expect((await card(app, "hub/genre/rpg.jpg")).status).toBe(404);
    expect((await card(app, "hub/genre/no-such-genre.jpg")).status).toBe(404);
    expect((await card(app, "hub/best/1800.jpg")).status).toBe(422);
  });

  it("draws a hub's wall once it has covers enough", async () => {
    offline();
    const games = Array.from({ length: 12 }, (_, i) =>
      buildGame({
        id: i + 1,
        slug: `game-${i + 1}`,
        title: `Game ${i + 1}`,
        release_date: "2015-05-18",
        box_art_url: `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co${i + 1}.jpg`,
      }),
    );
    const app = setup({ games, gameLogs: [], reviews: [], gameListItems: [] });
    const res = await card(app, "hub/best/2015.jpg");
    expect(res.status).toBe(200);
    // Each cover on the wall, at the small size.
    expect(fetched).toContain(
      "https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg",
    );
  }, 20_000);
});

describe("the pages that preview with them", () => {
  const image = (html: string) =>
    html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];

  it("names each card with its version and size", async () => {
    const app = setup();
    for (const [page, at] of [
      ["/review/1", /\/api\/v1\/share\/review\/1\.jpg\?v=[0-9a-f]{12}$/],
      [
        "/user/devuser",
        /\/api\/v1\/share\/profile\/devuser\.jpg\?v=[0-9a-f]{12}$/,
      ],
      [
        "/user/devuser/lists/1",
        /\/api\/v1\/share\/list\/1\.jpg\?v=[0-9a-f]{12}$/,
      ],
    ] as const) {
      const html = (await request(app).get(page)).text;
      expect(image(html)).toMatch(at);
      expect(html).toContain(
        '<meta property="og:image:width" content="1200" />',
      );
    }
  });

  it("previews a review whose author isn't open to all with the game alone", async () => {
    const app = setup({
      profiles: [
        buildProfile({ profile_visibility: "friends" }),
        buildProfile({ id: USER_B, username: "frienduser" }),
      ],
    });
    const html = (await request(app).get("/review/1")).text;
    expect(image(html)).toMatch(/\/api\/v1\/share\/game\/1\.jpg\?v=/);
  });

  it("keeps an adult game's preview to the site's own card", async () => {
    const html = (await request(setup()).get("/game/2")).text;
    expect(image(html)).toBe("https://playrates.app/og-default.jpg");
  });

  it("asks a version that the picture itself agrees with", async () => {
    offline();
    const app = setup();
    const html = (await request(app).get("/game/1")).text;
    const url = new URL(image(html)!);
    const res = await request(app).get(`${url.pathname}${url.search}`);
    expect(res.status).toBe(200);
  }, 20_000);
});
