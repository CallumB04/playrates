import { readFileSync } from "node:fs";
import { FIXED_PAGES, WRAPPED_FIRST_YEAR } from "@playrates/shared";
import { describe, expect, it } from "vitest";
import request from "supertest";
import { wrappedPublishedKey } from "../../src/modules/wrapped/wrapped.ready.js";
import { buildTestApp, USER_A, USER_B } from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildAwardCategory,
  buildAwardNominee,
  buildAwardShow,
  buildEvent,
  buildGame,
  buildMessage,
  buildGameLog,
  buildPlatform,
  buildProfile,
  buildReview,
  buildThread,
  doc,
} from "../helpers/fixtures.js";
import { SITE_CSP } from "../../src/config/siteHeaders.js";

describe("rendered pages", () => {
  it("gives a game page its own title, description and picture", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [buildGame({ avg_rating: 8.5, rating_count: 4 })],
      },
    });

    const response = await request(app).get("/game/1");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/text\/html/);
    expect(response.text).toContain(
      "<title>The Witcher 3: Wild Hunt (2015) / PlayRates</title>",
    );
    expect(response.text).toContain(
      "The Witcher 3: Wild Hunt (2015) on Steam. Critic score 92/100. Rated 8.5/10 from 4 ratings on PlayRates.",
    );
    // Its own card, drawn, and its size, so a preview lays out at once.
    expect(response.text).toMatch(
      /<meta property="og:image" content="https:\/\/playrates\.app\/api\/v1\/share\/game\/1\.jpg\?v=[0-9a-f]{12}" \/>/,
    );
    expect(response.text).toContain(
      '<meta property="og:image:width" content="1200" />',
    );
    expect(response.text).toContain('"@type":"AggregateRating"');
    expect(response.text).toContain(
      '<div id="root"><article class="prerender"><h1>The Witcher 3: Wild Hunt</h1>',
    );
  });

  it("carries the site's CSP rather than the API's", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app).get("/game/1");

    expect(response.headers["content-security-policy"]).toBe(SITE_CSP);
    expect(response.headers["x-frame-options"]).toBe("DENY");
  });

  it("keeps an adult game out of search and its art out of previews", async () => {
    const { app } = buildTestApp({
      seed: { ...baseSeed(), games: [buildGame({ has_sexual_content: true })] },
    });

    const response = await request(app).get("/game/1");

    expect(response.text).toContain('<meta name="robots" content="noindex" />');
    expect(response.text).not.toContain('example.test/cover.jpg" />');
  });

  it("404s a game that isn't there, and asks not to be indexed", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    for (const path of ["/game/999", "/game/abc"]) {
      const response = await request(app).get(path);
      expect(response.status, path).toBe(404);
      expect(response.text).toContain(
        "<title>Page not found / PlayRates</title>",
      );
      expect(response.text).toContain('content="noindex"');
    }
  });

  it("uses a profile's bio, and honours hiding from search", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        profiles: [
          buildProfile({
            bio: 'Soulslikes & "cozy" games',
            hide_from_search: true,
          }),
        ],
      },
    });

    const response = await request(app).get("/user/devuser");

    expect(response.text).toContain("<title>devuser / PlayRates</title>");
    expect(response.text).toContain(
      'content="Soulslikes &amp; &quot;cozy&quot; games"',
    );
    expect(response.text).toContain('<meta name="robots" content="noindex" />');
  });

  it("previews a profile's views as the profile, and 404s any other", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const view = await request(app).get("/user/devuser/reviews");
    expect(view.status).toBe(200);
    expect(view.text).toContain("<title>devuser / PlayRates</title>");

    const unknown = await request(app).get("/user/devuser/trophies");
    expect(unknown.status).toBe(404);
  });

  it("asks search engines to leave a private or friends-only profile out", async () => {
    for (const visibility of ["private", "friends"]) {
      const { app } = buildTestApp({
        seed: {
          ...baseSeed(),
          profiles: [buildProfile({ profile_visibility: visibility })],
        },
      });
      const response = await request(app).get("/user/devuser");
      expect(response.text).toContain(
        '<meta name="robots" content="noindex" />',
      );
    }
  });

  it("isn't a page for a thread about an adult game", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [buildGame({ id: 1, has_sexual_content: true })],
        communityThreads: [buildThread({ game_id: 1, title: "Secret plans" })],
      },
    });
    const response = await request(app).get("/community/thread/1");
    expect(response.status).toBe(404);
    expect(response.text).not.toContain("Secret plans");
    expect(response.text).toContain('<div id="root"></div>');
  });

  it("describes a thread by its opening message, escaped", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        communityThreads: [
          buildThread({ title: "</title><script>alert(1)</script>" }),
        ],
        communityMessages: [
          buildMessage({
            id: 1,
            is_opening: true,
            author_id: USER_A,
            body: doc("Which ending did you get?"),
          }),
        ],
      },
    });

    const response = await request(app).get("/community/thread/1");

    expect(response.text).not.toContain("<script>alert(1)</script>");
    expect(response.text).toContain(
      '<meta name="description" content="Which ending did you get?" />',
    );
  });

  it("tells crawlers to stay away from anything but the live site", async () => {
    const preview = buildTestApp({ seed: baseSeed() });
    const live = buildTestApp({ seed: baseSeed(), production: true });

    expect(
      (await request(preview.app).get("/game/1")).headers["x-robots-tag"],
    ).toBe("noindex");
    expect(
      (await request(live.app).get("/game/1")).headers["x-robots-tag"],
    ).toBeUndefined();
    expect((await request(preview.app).get("/robots.txt")).text).toContain(
      "Disallow: /\n",
    );
    expect((await request(live.app).get("/robots.txt")).text).toContain(
      "Sitemap: https://playrates.app/sitemap.xml",
    );
  });
});

describe("the sitemap", () => {
  const seed = () => ({
    ...baseSeed(),
    games: [
      buildGame({ id: 1, updated_at: "2026-09-01T10:00:00Z" }),
      buildGame({ id: 2, has_sexual_content: true }),
    ],
    communityThreads: [buildThread({ id: 7 })],
  });

  it("indexes the pages, the threads and the catalogue", async () => {
    const { app } = buildTestApp({ seed: seed(), production: true });

    const response = await request(app).get("/sitemap.xml");

    expect(response.headers["content-type"]).toMatch(/application\/xml/);
    expect(response.text).toContain(
      "<loc>https://playrates.app/sitemaps/games-1.xml</loc>",
    );
    expect(response.text).toContain(
      "<loc>https://playrates.app/sitemaps/threads.xml</loc>",
    );
  });

  it("lists games, leaving adult ones out", async () => {
    const { app } = buildTestApp({ seed: seed(), production: true });

    const response = await request(app).get("/sitemaps/games-1.xml");

    expect(response.text).toContain(
      "<loc>https://playrates.app/game/1</loc><lastmod>2026-09-01</lastmod>",
    );
    expect(response.text).not.toContain("/game/2<");
  });

  it("lists public profiles, and nobody who'd rather not be found", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        profiles: [
          buildProfile({ id: USER_A, username: "devuser" }),
          buildProfile({
            id: USER_B,
            username: "quietone",
            hide_from_search: true,
          }),
        ],
      },
      production: true,
    });

    expect((await request(app).get("/sitemap.xml")).text).toContain(
      "<loc>https://playrates.app/sitemaps/people.xml</loc>",
    );
    const people = (await request(app).get("/sitemaps/people.xml")).text;
    expect(people).toContain("<loc>https://playrates.app/user/devuser</loc>");
    expect(people).not.toContain("quietone");
  });

  it("404s a page of games past the end", async () => {
    const { app } = buildTestApp({ seed: seed(), production: true });

    expect((await request(app).get("/sitemaps/games-2.xml")).status).toBe(404);
  });

  it("lists threads and the fixed pages", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        communityThreads: [
          buildThread({ id: 7, game_id: 1 }),
          buildThread({ id: 8, game_id: 2 }),
        ],
      },
      production: true,
    });

    const threads = (await request(app).get("/sitemaps/threads.xml")).text;
    expect(threads).toContain("https://playrates.app/community/thread/7");
    // About an adult game: left out, as the game is.
    expect(threads).not.toContain("https://playrates.app/community/thread/8");
    expect((await request(app).get("/sitemaps/pages.xml")).text).toContain(
      "<loc>https://playrates.app/privacy</loc>",
    );
  });

  it("lists every fixed page search engines may index, and none marked noindex", async () => {
    const { app } = buildTestApp({ seed: seed(), production: true });

    const pages = (await request(app).get("/sitemaps/pages.xml")).text;

    expect(pages).toContain("<loc>https://playrates.app/people</loc>");
    for (const [path, page] of Object.entries(FIXED_PAGES)) {
      const listed = pages.includes(`<loc>https://playrates.app${path}</loc>`);
      expect({ path, listed }).toEqual({ path, listed: !page.noindex });
    }
  });
});

/* Most AI crawlers read the HTML and never run the app, so an empty #root
   told them nothing past the head. */
describe("page content for readers that never run the app", () => {
  const root = (html: string) =>
    html.slice(html.indexOf('<div id="root">'), html.indexOf("</body>"));

  const reviewed = () => ({
    ...baseSeed(),
    games: [buildGame({ avg_rating: 8.5, rating_count: 4, log_count: 6 })],
    gameLogs: [
      buildGameLog({ id: 1, user_id: USER_A, rating: 9 }),
      buildGameLog({ id: 2, user_id: USER_B, rating: 7 }),
    ],
    reviews: [
      buildReview({
        id: 1,
        log_id: 1,
        user_id: USER_A,
        body: "A <b>classic</b>.",
      }),
      buildReview({
        id: 2,
        log_id: 2,
        user_id: USER_B,
        body: "The ending is that Geralt",
        contains_spoilers: true,
      }),
    ],
  });

  it("writes out a game's facts, description and reviews", async () => {
    const { app } = buildTestApp({ seed: reviewed() });
    const html = root((await request(app).get("/game/1")).text);

    expect(html).toContain("<h1>The Witcher 3: Wild Hunt</h1>");
    expect(html).toContain("<dt>Platforms</dt><dd>Steam</dd>");
    expect(html).toContain(
      "<dt>PlayRates rating</dt><dd>8.5/10 from 4 ratings</dd>",
    );
    expect(html).toContain("<dt>Critic score</dt><dd>92/100</dd>");
    expect(html).toContain("<p>An open world RPG.</p>");
    expect(html).toContain("<strong>devuser</strong> · 9/10");
    // Escaped: a review is written by a user.
    expect(html).toContain("A &lt;b&gt;classic&lt;/b&gt;.");
  });

  it("keeps a spoiler's text and a private author's name to themselves", async () => {
    const seed = reviewed();
    seed.profiles = [
      seed.profiles[0]!,
      buildProfile({
        id: USER_B,
        username: "frienduser",
        profile_visibility: "friends",
      }),
    ];
    const { app } = buildTestApp({ seed });
    const html = root((await request(app).get("/game/1")).text);

    expect(html).not.toContain("Geralt");
    expect(html).toContain("Contains spoilers.");
    expect(html).not.toContain("frienduser");
    expect(html).toContain("<strong>A private account</strong>");
  });

  it("says nothing more about an adult game", async () => {
    const { app } = buildTestApp({
      seed: { ...baseSeed(), games: [buildGame({ has_sexual_content: true })] },
    });
    expect((await request(app).get("/game/1")).text).toContain(
      '<div id="root"></div>',
    );
  });

  it("gives a public profile its bio and reviews, a private one its name", async () => {
    const open = buildTestApp({
      seed: {
        ...reviewed(),
        profiles: [buildProfile({ bio: "Soulslikes only." })],
      },
    });
    const openHtml = root((await request(open.app).get("/user/devuser")).text);
    expect(openHtml).toContain("<p>Soulslikes only.</p>");
    expect(openHtml).toContain("<strong>The Witcher 3: Wild Hunt</strong>");

    const closed = buildTestApp({
      seed: {
        ...reviewed(),
        profiles: [
          buildProfile({
            bio: "Soulslikes only.",
            profile_visibility: "private",
          }),
        ],
      },
    });
    const closedHtml = root(
      (await request(closed.app).get("/user/devuser")).text,
    );
    expect(closedHtml).toContain("This profile is private.");
    expect(closedHtml).not.toContain("Soulslikes");
    expect(closedHtml).not.toContain("Witcher");
  });

  it("leaves a profile hidden from search empty", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        profiles: [buildProfile({ hide_from_search: true })],
      },
    });
    expect((await request(app).get("/user/devuser")).text).toContain(
      '<div id="root"></div>',
    );
  });

  it("writes out a thread's opening post and replies, spoilers hidden", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        communityThreads: [buildThread()],
        communityMessages: [
          buildMessage({
            id: 1,
            is_opening: true,
            body: doc("Which side quest stayed with you?"),
          }),
          buildMessage({
            id: 2,
            author_id: USER_B,
            body: doc("The Bloody Baron, easily."),
          }),
          buildMessage({
            id: 3,
            author_id: USER_B,
            deleted_at: "2026-01-01T00:00:00Z",
            body: null,
          }),
        ],
      },
    });
    const html = root((await request(app).get("/community/thread/1")).text);

    expect(html).toContain("<h1>Best side quest?</h1>");
    expect(html).toContain(
      "A thread about The Witcher 3: Wild Hunt started by devuser",
    );
    expect(html).toContain("<p>Which side quest stayed with you?</p>");
    expect(html).toContain("<strong>frienduser</strong>");
    expect(html).toContain("The Bloody Baron, easily.");
    // The deleted reply leaves no row behind.
    expect(html.match(/<li>/g)).toHaveLength(1);
  });
});

describe("every other page", () => {
  it("gives a fixed page its own title and canonical", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app).get("/privacy");

    expect(response.status).toBe(200);
    expect(response.text).toContain("<title>Privacy / PlayRates</title>");
    expect(response.text).toContain(
      '<link rel="canonical" href="https://playrates.app/privacy" />',
    );
    expect(response.headers["cache-control"]).toContain("s-maxage");
  });

  it("never lets the CDN go on showing a member's page once it's stale", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        gameLogs: [buildGameLog()],
        reviews: [buildReview()],
      },
    });

    for (const path of [
      "/user/devuser",
      "/user/devuser/reviews",
      "/review/1",
    ]) {
      const response = await request(app).get(path);
      expect(response.status, path).toBe(200);
      expect(response.headers["cache-control"], path).toBe(
        "public, max-age=0, s-maxage=60",
      );
    }
  });

  it("asks search engines to leave out someone's own pages", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    for (const path of ["/settings", "/progress", "/admin/errors"]) {
      const response = await request(app).get(path);
      expect(response.status, path).toBe(200);
      expect(response.text, path).toContain(
        '<meta name="robots" content="noindex" />',
      );
    }
  });

  it("answers an address the app doesn't have with a real 404", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app).get("/no-such-page");

    expect(response.status).toBe(404);
    expect(response.text).toContain(
      "<title>Page not found / PlayRates</title>",
    );
    expect(response.text).toContain('<meta name="robots" content="noindex" />');
  });

  it("sends the old /catalogue on to the library, filters and all", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app).get("/catalogue?genre=rpg");

    expect(response.status).toBe(301);
    expect(response.headers.location).toBe("/library?genre=rpg");
  });

  it("leaves the API's CORS preflights to the API", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .options("/api/v1/games")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "GET");

    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );
  });

  it("leaves the API to the API", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app).get("/api/v1/no-such-endpoint");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("not_found");
  });

  it("sends the old page for parents to its part of the privacy policy", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    const response = await request(app).get("/parents");
    expect(response.status).toBe(301);
    expect(response.headers.location).toBe("/privacy#parents");
  });

  /* The app's routes are in App.tsx; a new one there without a page here
     would be served as a 404. */
  it("has a page for every route in the app", async () => {
    const appSource = readFileSync(
      new URL("../../../frontend/src/App.tsx", import.meta.url),
      "utf8",
    );
    const paths = [...appSource.matchAll(/path="([^"]+)"/g)].map((m) => m[1]!);
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [buildGame({ id: 1 })],
        communityThreads: [buildThread({ id: 1 })],
        gameLogs: [buildGameLog({ id: 1 })],
        reviews: [buildReview({ id: 1 })],
        events: [buildEvent()],
        awardShows: [buildAwardShow()],
        settings: { [wrappedPublishedKey(WRAPPED_FIRST_YEAR)]: "2026-12-10" },
      },
    });

    const sample = (path: string) =>
      path
        .replace(":username", "devuser")
        .replace(":targetUsername?", "devuser")
        .replace("/:view?", "/games")
        .replace(":gameID", "1")
        .replace(":threadId", "1")
        .replace(":topic", "retro")
        .replace(":reviewId", "1")
        // A year whose Wrapped has opened; 2024 never had one.
        .replace("/wrapped/:year", `/wrapped/${WRAPPED_FIRST_YEAR}`)
        .replace(":year", "2024")
        .replace("/genre/:slug", "/genre/indie")
        .replace("/platform/:slug", `/platform/${buildPlatform().slug}`)
        .replace("/events/:slug", `/events/${buildEvent().slug}`)
        .replace("/*", "/anything");

    const checked = paths.filter(
      // The catch-all, and a list, which needs one of its own to exist.
      (path) => path !== "*" && !path.includes(":listId"),
    );
    expect(checked.length).toBeGreaterThan(15);
    for (const path of checked) {
      const response = await request(app).get(sample(path));
      expect([200, 301], `${path} -> ${sample(path)}`).toContain(
        response.status,
      );
    }
  });
});

describe("list and Gaming 25 pages for readers that never run the app", () => {
  it("writes out a public list's games in its order", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [
          buildGame({
            id: 1,
            title: "Outer Wilds",
            release_date: "2019-05-28",
          }),
          buildGame({ id: 2, title: "Celeste", release_date: "2018-01-25" }),
          buildGame({ id: 3, title: "Hidden One", has_sexual_content: true }),
        ],
        gameLists: [
          {
            id: 1,
            user_id: USER_A,
            name: "Best of",
            description: "Short and perfect.",
            visibility: "everyone",
            colour: null,
            ranked: true,
            kind: "ranked" as const,
            cover_game_ids: [],
            created_at: "2026-10-01T00:00:00.000Z",
            updated_at: "2026-10-02T00:00:00.000Z",
          },
        ],
        gameListItems: [
          {
            list_id: 1,
            game_id: 2,
            position: 2,
            added_at: "2026-10-01T00:00:00.000Z",
          },
          {
            list_id: 1,
            game_id: 1,
            position: 1,
            added_at: "2026-10-01T00:00:00.000Z",
          },
          {
            list_id: 1,
            game_id: 3,
            position: 3,
            added_at: "2026-10-01T00:00:00.000Z",
          },
        ],
      },
    });

    const html = (await request(app).get("/user/devuser/lists/1")).text;
    const body = html.slice(html.indexOf('<div id="root">'));

    expect(body).toContain("Best of");
    expect(body).toContain("Short and perfect.");
    expect(body.indexOf("1. Outer Wilds")).toBeLessThan(
      body.indexOf("2. Celeste"),
    );
    expect(body).not.toContain("Hidden One");
  });

  it("writes out a tier list by tier, S down, then the games not in one", async () => {
    const item = (game_id: number, position: number, tier: string | null) => ({
      list_id: 1,
      game_id,
      position,
      added_at: "2026-10-01T00:00:00.000Z",
      tier,
    });
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [
          buildGame({ id: 1, title: "Outer Wilds" }),
          buildGame({ id: 2, title: "Celeste" }),
          buildGame({ id: 3, title: "Hades" }),
        ],
        gameLists: [
          {
            id: 1,
            user_id: USER_A,
            name: "Indies",
            description: "",
            visibility: "everyone",
            colour: null,
            ranked: false,
            kind: "tier" as const,
            cover_game_ids: [],
            created_at: "2026-10-01T00:00:00.000Z",
            updated_at: "2026-10-02T00:00:00.000Z",
          },
        ],
        gameListItems: [item(2, 0, "s"), item(1, 1, "b"), item(3, 2, null)],
      },
    });

    const html = (await request(app).get("/user/devuser/lists/1")).text;
    const body = html.slice(html.indexOf('<div id="root">'));
    const at = (text: string) => body.indexOf(text);

    expect(body).toContain("A tier list by");
    expect(at("S tier")).toBeLessThan(at("Celeste"));
    expect(at("Celeste")).toBeLessThan(at("B tier"));
    expect(at("B tier")).toBeLessThan(at("Outer Wilds"));
    expect(at("Unplaced")).toBeLessThan(at("Hades"));
  });
});

describe("structured data", () => {
  const jsonLd = (html: string) =>
    [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
      .map((m) => JSON.parse(m[1]!) as Record<string, unknown>)
      .find((d) => d["@type"] !== "Organization" && d["@type"] !== "WebSite");

  it("describes a game with its genres, makers and a trail", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [
          buildGame({
            id: 1,
            title: "Hades",
            description: "Fight out of hell.",
            developers: ["Supergiant Games"],
            publishers: ["Supergiant Games"],
          }),
        ],
      },
    });

    const data = jsonLd((await request(app).get("/game/1")).text)!;
    const graph = data["@graph"] as Record<string, unknown>[];
    const game = graph.find((d) => d["@type"] === "VideoGame")!;
    expect(game).toMatchObject({
      name: "Hades",
      description: "Fight out of hell.",
      author: [{ "@type": "Organization", name: "Supergiant Games" }],
    });
    expect(graph.find((d) => d["@type"] === "BreadcrumbList")).toBeDefined();
  });

  it("calls a thread a forum post, and a public profile a profile page", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [buildGame({ id: 1, title: "Hades" })],
        communityThreads: [buildThread({ id: 1, game_id: 1 })],
      },
    });

    const thread = jsonLd(
      (await request(app).get("/community/thread/1")).text,
    )!;
    expect(thread["@type"]).toBe("DiscussionForumPosting");
    expect(thread.about).toMatchObject({ name: "Hades" });

    const profile = jsonLd((await request(app).get("/user/devuser")).text)!;
    expect(profile["@type"]).toBe("ProfilePage");
  });

  it("gives a list its trail, and a list kept to friends none", async () => {
    const list = (visibility: "everyone" | "friends") =>
      buildTestApp({
        seed: {
          ...baseSeed(),
          gameLists: [
            {
              id: 1,
              user_id: USER_A,
              name: "Best of",
              description: "",
              visibility,
              colour: null,
              ranked: false,
              kind: "list" as const,
              cover_game_ids: [],
              created_at: "2026-10-01T00:00:00.000Z",
              updated_at: "2026-10-02T00:00:00.000Z",
            },
          ],
        },
      }).app;
    const trail = async (visibility: "everyone" | "friends") =>
      [
        ...(
          await request(list(visibility)).get("/user/devuser/lists/1")
        ).text.matchAll(
          /<script type="application\/ld\+json">(.*?)<\/script>/gs,
        ),
      ]
        .map((m) => JSON.parse(m[1]!) as Record<string, unknown>)
        .find((d) => d["@type"] === "BreadcrumbList");

    expect(
      ((await trail("everyone"))!.itemListElement as { item: string }[]).map(
        (c) => c.item,
      ),
    ).toEqual([
      "https://playrates.app/user/devuser",
      "https://playrates.app/user/devuser/lists",
      "https://playrates.app/user/devuser/lists/1",
    ]);
    expect(await trail("friends")).toBeUndefined();
  });

  it("says nothing about a profile that isn't public", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        profiles: [buildProfile({ profile_visibility: "private" })],
      },
    });
    expect(
      jsonLd((await request(app).get("/user/devuser")).text),
    ).toBeUndefined();
  });
});

describe("hub pages", () => {
  const hubSeed = () => ({
    ...baseSeed(),
    games: [
      buildGame({
        id: 1,
        title: "Outer Wilds",
        release_date: "2019-05-28",
        critic_score: 85,
      }),
      buildGame({
        id: 2,
        title: "Disco Elysium",
        release_date: "2019-10-15",
        critic_score: 91,
      }),
      buildGame({
        id: 3,
        title: "Hidden One",
        release_date: "2019-06-01",
        has_sexual_content: true,
      }),
    ],
  });

  it("lists a year's best, best reviewed first, adult games left out", async () => {
    const { app } = buildTestApp({ seed: hubSeed() });

    const html = (await request(app).get("/games/best/2019")).text;
    const body = html.slice(html.indexOf('<div id="root">'));

    expect(html).toContain(
      "<title>Best games of 2019, ranked / PlayRates</title>",
    );
    expect(body.indexOf("Disco Elysium")).toBeLessThan(
      body.indexOf("Outer Wilds"),
    );
    expect(body).not.toContain("Hidden One");
  });

  it("names a year's top games in its search line and links every game", async () => {
    const { app } = buildTestApp({ seed: hubSeed() });

    const html = (await request(app).get("/games/best/2019")).text;
    const body = html.slice(html.indexOf('<div id="root">'));

    expect(html).toContain(
      "The best games of 2019, ranked: Disco Elysium, Outer Wilds and more",
    );
    expect(body).toContain('<a href="/game/2">Disco Elysium</a>');
    expect(body).toContain("Critic score 91");
    expect(body).toContain("<h2>Most played in 2019</h2>");
    expect(body).toContain('<a href="/games/best/2018">Best games of 2018</a>');
    expect(body).toContain('<a href="/games/best/2020">Best games of 2020</a>');
  });

  it("puts a game known to thousands above a perfect score few have seen", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [
          buildGame({
            id: 1,
            title: "Few Saw It",
            release_date: "2019-02-01",
            critic_score: 100,
            igdb_rating_count: 5,
          }),
          buildGame({
            id: 2,
            title: "Everyone Played It",
            release_date: "2019-03-01",
            critic_score: 93,
            igdb_rating_count: 2400,
          }),
        ],
      },
    });

    const html = (await request(app).get("/games/best/2019")).text;
    const body = html.slice(html.indexOf('<div id="root">'));

    expect(body.indexOf("Everyone Played It")).toBeLessThan(
      body.indexOf("Few Saw It"),
    );
  });

  it("gives a genre or platform its intro where it has one", async () => {
    const { app } = buildTestApp({
      seed: {
        ...hubSeed(),
        platforms: [buildPlatform({ slug: "linux", display_name: "Linux" })],
      },
    });

    const html = (await request(app).get("/games/platform/linux")).text;

    expect(html).toContain("Games with a Linux release of their own");
  });

  it("names a genre as people do, and lists its games", async () => {
    const { app } = buildTestApp({
      seed: {
        ...hubSeed(),
        genres: [{ slug: "role-playing-rpg", name: "Role-playing (RPG)" }],
      },
    });

    const html = (await request(app).get("/games/genre/role-playing-rpg")).text;

    expect(html).toContain("<title>Role-playing games / PlayRates</title>");
    expect(html).toContain("<h1>Role-playing games</h1>");
    expect(html).not.toContain("(RPG)");
  });

  it("sends the library's old genre links to the genre's page", async () => {
    const { app } = buildTestApp({ seed: hubSeed() });
    const get = (path: string) => request(app).get(path);

    const one = await get("/library?genre=indie&platform=xbox&sort=title");
    expect(one.status).toBe(301);
    expect(one.headers.location).toBe(
      "/games/genre/indie?platform=xbox&sort=title",
    );
    expect((await get("/library?genre=indie")).headers.location).toBe(
      "/games/genre/indie",
    );
    // Nowhere to send these: they stay a filter, or are no genre at all.
    for (const genre of ["indie,puzzle", "//evil.test", ""]) {
      const { status } = await get(`/library?genre=${genre}`);
      expect(status, genre).toBe(200);
    }
  });

  it("has no page for Game Pass, and lists none for search engines", async () => {
    const { app } = buildTestApp({
      seed: {
        ...hubSeed(),
        platforms: [
          buildPlatform({ slug: "linux", display_name: "Linux" }),
          buildPlatform({ slug: "pc-game-pass", display_name: "Game Pass" }),
        ],
      },
    });

    expect(
      (await request(app).get("/games/platform/pc-game-pass")).status,
    ).toBe(404);
    const map = (await request(app).get("/sitemaps/hubs.xml")).text;
    expect(map).toContain("/games/platform/linux");
    expect(map).not.toContain("pc-game-pass");
  });

  it("404s a genre, platform or year the site doesn't have", async () => {
    const { app } = buildTestApp({ seed: hubSeed() });

    for (const path of [
      "/games/genre/nope",
      "/games/platform/nope",
      "/games/best/1900",
    ]) {
      expect((await request(app).get(path)).status, path).toBe(404);
    }
  });

  it("asks search engines to leave out a hub with nothing in it", async () => {
    const { app } = buildTestApp({ seed: hubSeed() });

    const html = (await request(app).get("/games/upcoming")).text;

    expect(html).toContain('<meta name="robots" content="noindex" />');
  });

  it("lists the hubs in their own sitemap", async () => {
    const { app } = buildTestApp({ seed: hubSeed(), production: true });

    const hubs = (await request(app).get("/sitemaps/hubs.xml")).text;

    expect(hubs).toContain("<loc>https://playrates.app/games/upcoming</loc>");
    expect(hubs).toContain("<loc>https://playrates.app/games/best/2019</loc>");
    expect(hubs).toContain(
      "<loc>https://playrates.app/games/genre/indie</loc>",
    );
    // This year's best changes by the day; an old year's doesn't.
    expect(hubs).toMatch(
      new RegExp(
        `/games/best/${new Date().getUTCFullYear()}</loc><lastmod>\\d{4}-\\d{2}-\\d{2}</lastmod>`,
      ),
    );
    expect(hubs).toContain(
      "<loc>https://playrates.app/games/best/2019</loc></url>",
    );
  });
});

describe("review pages", () => {
  const long = "Held up far better than I expected. ".repeat(8);
  const seed = (review: Parameters<typeof buildReview>[0] = {}) => ({
    ...baseSeed(),
    gameLogs: [buildGameLog({ id: 1, user_id: USER_A, game_id: 1, rating: 9 })],
    reviews: [buildReview({ id: 5, log_id: 1, body: long, ...review })],
  });

  it("gives a review its own page, with Review data", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app).get("/review/5");
    expect(response.status).toBe(200);
    expect(response.text).toContain("devuser’s review of");
    expect(response.text).toContain('"@type":"Review"');
    expect(response.text).toContain('"bestRating":10');
    expect(response.text).not.toContain('content="noindex"');
  });

  it("keeps a spoiler off the page", async () => {
    const { app } = buildTestApp({
      seed: seed({
        contains_spoilers: true,
        body: "The twist is that " + long,
      }),
    });
    const response = await request(app).get("/review/5");
    expect(response.text).not.toContain("The twist is that");
    expect(response.text).toContain("It contains spoilers.");
  });

  it("isn't a page when the game is adult", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        games: [buildGame({ id: 1, has_sexual_content: true })],
      },
    });
    const response = await request(app).get("/review/5");
    expect(response.status).toBe(404);
    expect(response.text).not.toContain("Held up far better");
  });

  it("isn't a page at all when private", async () => {
    const { app } = buildTestApp({ seed: seed({ is_public: false }) });
    expect((await request(app).get("/review/5")).status).toBe(404);
    expect((await request(app).get("/api/v1/reviews/5")).status).toBe(404);
  });

  it("is listed in the sitemap when it has something to say", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await request(app).get("/sitemaps/people.xml")).text).toContain(
      "/review/5",
    );
    const short = buildTestApp({ seed: seed({ body: "Great." }) });
    expect(
      (await request(short.app).get("/sitemaps/people.xml")).text,
    ).not.toContain("/review/5");
  });

  it("answers the API with the review", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app).get("/api/v1/reviews/5");
    expect(response.body).toMatchObject({
      id: 5,
      rating: 9,
      author: { username: "devuser" },
    });
  });
});

describe("event pages", () => {
  const seed = (
    event: Parameters<typeof buildEvent>[0] = {},
    show: Parameters<typeof buildAwardShow>[0] = {},
  ) => ({
    ...baseSeed(),
    games: [
      buildGame({ id: 1, title: "Game One" }),
      buildGame({ id: 2, title: "Game Two" }),
    ],
    events: [buildEvent(event)],
    awardShows: [buildAwardShow(show)],
    awardCategories: [
      buildAwardCategory(),
      buildAwardCategory({
        id: 11,
        slug: "best-performance",
        name: "Best Performance",
        headline: false,
        position: 1,
      }),
    ],
    awardNominees: [
      buildAwardNominee(),
      buildAwardNominee({ id: 101, game_id: 2, won: true, position: 1 }),
      buildAwardNominee({
        id: 110,
        category_id: 11,
        game_id: 2,
        label: "An Actor",
        detail: "as the lead",
      }),
    ],
  });

  it("names an event's nominees for readers that never run the app", async () => {
    const { app } = buildTestApp({ seed: seed() });

    const response = await request(app).get("/events/the-game-awards-2026");

    expect(response.status).toBe(200);
    expect(response.text).toContain(
      "<title>The Game Awards 2026: nominees and picks / PlayRates</title>",
    );
    expect(response.text).toContain('"@type":"Event"');
    expect(response.text).toContain('"startDate":"2099-12-11T03:30:00.000Z"');
    expect(response.text).toContain("Gaming’s biggest night.");
    expect(response.text).toContain("Game of the Year");
    expect(response.text).toContain("Game One");
    expect(response.text).toContain("An Actor");
    expect(response.text).toContain("Game Two · as the lead");
    expect(response.text).not.toContain('content="noindex"');
  });

  it("names the winners once the results are out", async () => {
    const { app } = buildTestApp({
      seed: seed({}, { results_at: "2026-12-11T04:00:00.000Z" }),
    });

    const response = await request(app).get("/events/the-game-awards-2026");

    expect(response.text).toContain(
      "<title>The Game Awards 2026: the winners / PlayRates</title>",
    );
    expect(response.text).toContain("Winner");
  });

  it("answers 404 for a draft", async () => {
    const { app } = buildTestApp({ seed: seed({ published_at: null }) });

    expect(
      (await request(app).get("/events/the-game-awards-2026")).status,
    ).toBe(404);
  });

  it("names a showcase's reveals, as a different kind of event", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        events: [
          buildEvent({
            kind: "showcase",
            slug: "winter-showcase",
            name: "Winter Showcase",
            logo: null,
          }),
        ],
        awardShows: [],
        showcaseEvents: [1],
        showcaseReveals: [
          {
            id: 1,
            event_id: 1,
            game_id: 2,
            label: null,
            tag: "premiere" as const,
            position: 0,
          },
        ],
      },
    });

    const response = await request(app).get("/events/winter-showcase");

    expect(response.text).toContain(
      "<title>Winter Showcase: every reveal / PlayRates</title>",
    );
    expect(response.text).toContain("Every reveal");
    expect(response.text).toContain("World premiere");
  });

  it("lists published events, and puts them in their own sitemap", async () => {
    const { app } = buildTestApp({ seed: seed(), production: true });

    const index = await request(app).get("/events");
    expect(index.status).toBe(200);
    expect(index.text).toContain("<title>Events / PlayRates</title>");
    expect(index.text).toContain(
      "https://playrates.app/events/the-game-awards-2026",
    );

    const map = (await request(app).get("/sitemaps/events.xml")).text;
    expect(map).toContain("<loc>https://playrates.app/events</loc>");
    expect(map).toContain(
      "<loc>https://playrates.app/events/the-game-awards-2026</loc>",
    );
    expect((await request(app).get("/sitemap.xml")).text).toContain(
      "/sitemaps/events.xml",
    );
  });
});

describe("search pages added for the catalogue", () => {
  it("lists the games-like pages of games people know, leaving out adult and obscure ones", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [
          buildGame({ id: 1, igdb_rating_count: 900, similar_igdb_ids: [5] }),
          buildGame({ id: 2, igdb_rating_count: 3, similar_igdb_ids: [5] }),
          buildGame({
            id: 3,
            igdb_rating_count: 900,
            similar_igdb_ids: [5],
            has_sexual_content: true,
          }),
          buildGame({ id: 4, igdb_rating_count: 900, similar_igdb_ids: [] }),
        ],
      },
      production: true,
    });

    const index = (await request(app).get("/sitemap.xml")).text;
    const similar = (await request(app).get("/sitemaps/similar.xml")).text;

    expect(index).toContain(
      "<loc>https://playrates.app/sitemaps/similar.xml</loc>",
    );
    expect(similar).toContain(
      "<loc>https://playrates.app/game/1/similar</loc>",
    );
    for (const id of [2, 3, 4]) {
      expect(similar).not.toContain(`/game/${id}/similar<`);
    }
  });

  it("gives a game its other names and links to the pages it belongs on", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        games: [
          buildGame({
            id: 1,
            title: "Final Fantasy IX",
            release_date: "2000-07-07",
            alt_names: ["FF9", "FINAL FANTASY IX", "Final Fantasy 9"],
            similar_igdb_ids: [5],
          }),
        ],
      },
    });

    const html = (await request(app).get("/game/1")).text;

    expect(html).toContain('"alternateName":["FF9","Final Fantasy 9"]');
    expect(html).toContain(
      "<dt>Also known as</dt><dd>FF9, Final Fantasy 9</dd>",
    );
    expect(html).toContain('<a href="/games/platform/steam">Steam games</a>');
    expect(html).toContain('<a href="/games/best/2000">Best games of 2000</a>');
    expect(html).toContain(
      '<a href="/game/1/similar">Games like Final Fantasy IX</a>',
    );
  });

  it("tells a reader without the app what the home page is, and links the catalogue", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const html = (await request(app).get("/")).text;

    expect(html).toContain("<h1>PlayRates, the video game tracker</h1>");
    expect(html).toContain('<a href="/games/upcoming">Upcoming games</a>');
    expect(html).toContain('<a href="/games/genre/indie">Indie games</a>');
  });

  it("links the library to the catalogue and the community to its threads", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        communityThreads: [buildThread({ id: 7, title: "Best boss fights?" })],
      },
    });

    const library = (await request(app).get("/library")).text;
    const community = (await request(app).get("/community")).text;

    expect(library).toContain(FIXED_PAGES["/library"]!.description!);
    expect(library).toContain('<a href="/games/upcoming">Upcoming games</a>');
    expect(community).toContain(
      '<a href="/community/thread/7">Best boss fights?</a>',
    );
  });
});
