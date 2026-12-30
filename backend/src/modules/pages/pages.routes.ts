import { Router, type Request, type Response } from "express";
import {
  FIXED_PAGES,
  hubPath,
  isProfileView,
  pageTitle,
  SITE_DESCRIPTION,
} from "@playrates/shared";
import { env } from "../../config/env.js";
import { SITE_HEADERS } from "../../config/siteHeaders.js";
import type { Logger } from "../../lib/logger.js";
import { buildBody, injectBody } from "./body.js";
import { buildHead, DEFAULT_IMAGE, injectHead, type HeadMeta } from "./head.js";
import type { PagesService } from "./pages.service.js";
import type { SitemapRepository } from "./sitemap.repository.js";
import {
  gameEntries,
  gamePages,
  GAMES_PER_SITEMAP,
  robotsTxt,
  similarEntries,
  sitemapIndex,
  STATIC_PATHS,
  threadEntries,
  urlSet,
} from "./sitemap.js";
import type { TemplateSource } from "./template.js";

interface Deps {
  service: PagesService;
  sitemap: SitemapRepository;
  template: TemplateSource;
  logger: Logger;
  /** Only the live site asks to be indexed. */
  production: boolean;
}

// Long enough to spare the database a crawler's attention; short enough
// that an edit shows in a preview the same day.
const PAGE_CACHE =
  "public, max-age=0, s-maxage=300, stale-while-revalidate=86400";
/* Someone's own pages carry their words, so a profile made private, or a
   review deleted, is gone from the CDN within the minute. */
const MEMBER_CACHE = "public, max-age=0, s-maxage=60";
const SITEMAP_CACHE = "public, max-age=3600, s-maxage=86400";

const NOT_FOUND: Omit<HeadMeta, "path"> = {
  title: pageTitle("Page not found"),
  description: SITE_DESCRIPTION,
  image: DEFAULT_IMAGE,
  card: "summary",
  noindex: true,
};

const numericParam = (value: unknown): number | null =>
  typeof value === "string" && /^\d{1,15}$/.test(value) ? Number(value) : null;

/* Where to fetch the app's index.html when it isn't on disk. Never from the
   request's Host header: the copy is kept for the instance's lifetime, so a
   forged host would poison every page it serves after. */
const templateOrigin = () =>
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : env().SITE_URL;

/* Every path but the ones the API and the platform keep for themselves. */
const NOT_A_PAGE_OF_OURS = /^\/(?!api(\/|$)|health$).*/;

/**
 * Every page the app has, each with its own head: games, profiles, lists
 * and threads from their data, the fixed pages from FIXED_PAGES. Anything
 * else is a 404, so a mistyped address isn't a page search engines keep.
 *
 * Mounted ahead of helmet, since these are pages rather than API responses
 * and carry the site's CSP instead of the API's.
 */
export const createPagesRouter = ({
  service,
  sitemap,
  template,
  logger,
  production,
}: Deps): Router => {
  const router = Router();

  const siteHeaders = (res: Response) => {
    for (const [name, value] of Object.entries(SITE_HEADERS)) {
      res.setHeader(name, value);
    }
    if (!production) res.setHeader("X-Robots-Tag", "noindex");
  };

  const render =
    (load: (req: Request) => Promise<HeadMeta | null>, cache = PAGE_CACHE) =>
    async (req: Request, res: Response) => {
      const html = await template(templateOrigin());
      siteHeaders(res);
      res.type("html");

      let meta: HeadMeta | null | undefined;
      try {
        meta = await load(req);
      } catch (error) {
        /* A preview is not worth a broken page: serve the app as it is
           and let it fetch for itself. */
        logger.warn({ err: error, path: req.path }, "page head failed");
        res.setHeader("Cache-Control", "no-store");
        res.send(html);
        return;
      }

      if (meta === null) {
        res.status(404).setHeader("Cache-Control", "no-store");
        res.send(injectHead(html, buildHead({ ...NOT_FOUND, path: req.path })));
        return;
      }

      res.setHeader("Cache-Control", cache);
      const page = injectHead(html, buildHead(meta));
      res.send(meta.body ? injectBody(page, buildBody(meta.body)) : page);
    };

  router.get(
    "/game/:id",
    render(async (req) => {
      const id = numericParam(req.params.id);
      return id === null ? null : service.game(id);
    }),
  );

  router.get(
    "/user/:username",
    render((req) => service.profile(String(req.params.username)), MEMBER_CACHE),
  );

  // Ahead of /:view, which would take "gaming-25" for a view and 404 it.
  router.get(
    "/user/:username/gaming-25",
    render(
      (req) => service.gaming25(String(req.params.username)),
      MEMBER_CACHE,
    ),
  );

  router.get(
    "/user/:username/wrapped/:year",
    render(async (req) => {
      const year = numericParam(req.params.year);
      return year === null
        ? null
        : service.wrapped(String(req.params.username), year);
    }, MEMBER_CACHE),
  );

  // A view of a profile previews as the profile; an unknown one is a 404.
  router.get(
    "/user/:username/:view",
    render(
      async (req) =>
        isProfileView(String(req.params.view))
          ? service.profile(String(req.params.username))
          : null,
      MEMBER_CACHE,
    ),
  );

  router.get(
    "/user/:username/lists/:id",
    render(async (req) => {
      const id = numericParam(req.params.id);
      return id === null ? null : service.list(String(req.params.username), id);
    }, MEMBER_CACHE),
  );

  // Pages of games chosen one way: a year's best, a genre, a platform,
  // what's coming, and games like one game.
  router.get(
    "/games/best/:year",
    render(async (req) => {
      const year = numericParam(req.params.year);
      return year === null ? null : service.hub({ kind: "year", year });
    }),
  );
  router.get(
    "/games/genre/:slug",
    render((req) =>
      service.hub({ kind: "genre", slug: String(req.params.slug) }),
    ),
  );
  router.get(
    "/games/platform/:slug",
    render((req) =>
      service.hub({ kind: "platform", slug: String(req.params.slug) }),
    ),
  );
  router.get(
    "/games/upcoming",
    render(() => service.hub({ kind: "upcoming" })),
  );
  router.get(
    "/game/:id/similar",
    render(async (req) => {
      const gameId = numericParam(req.params.id);
      return gameId === null ? null : service.hub({ kind: "similar", gameId });
    }),
  );

  router.get(
    "/events",
    render(() => service.events()),
  );
  router.get(
    "/events/:slug",
    render((req) => service.event(String(req.params.slug))),
  );

  router.get(
    "/review/:id",
    render(async (req) => {
      const id = numericParam(req.params.id);
      return id === null ? null : service.review(id);
    }, MEMBER_CACHE),
  );

  // A page of its own until v1.2.1.
  router.get("/parents", (_req, res) => res.redirect(301, "/privacy#parents"));

  // A topic for a few days in December 2026, long enough to be in the
  // sitemap.
  router.get("/community/topic/parents", (_req, res) =>
    res.redirect(301, "/community"),
  );
  router.get(
    "/community/topic/:topic",
    render((req) => service.topic(String(req.params.topic))),
  );

  router.get(
    "/community/thread/:id",
    render(async (req) => {
      const id = numericParam(req.params.id);
      return id === null ? null : service.thread(id);
    }),
  );

  // The home page's head is the one index.html carries already; its body
  // is the pitch and the way into the catalogue, for what doesn't run it.
  router.get("/", async (_req, res) => {
    const html = await template(templateOrigin());
    siteHeaders(res);
    res
      .type("html")
      .setHeader("Cache-Control", PAGE_CACHE)
      .send(injectBody(html, buildBody(await service.homeBody())));
  });

  // One genre was a filter on the library before it had a page. Several
  // have none to go to, and stay a filter.
  router.get("/library", (req, res, next) => {
    const { genre } = req.query;
    if (typeof genre !== "string" || !/^[\w-]+$/.test(genre)) return next();
    const rest = new URLSearchParams(req.originalUrl.split("?")[1]);
    rest.delete("genre");
    const path = hubPath({ kind: "genre", slug: genre, name: "" });
    res.redirect(301, rest.size > 0 ? `${path}?${rest}` : path);
  });

  for (const [path, page] of Object.entries(FIXED_PAGES)) {
    router.get(
      path,
      render(async () => ({
        title: pageTitle(page.title),
        description: page.description ?? SITE_DESCRIPTION,
        path,
        image: DEFAULT_IMAGE,
        card: page.noindex ? "summary" : "summary_large_image",
        noindex: page.noindex,
        body: await service.fixedBody(path),
      })),
    );
  }

  // The admin's own pages: the app, and nothing to list.
  router.get(
    /^\/admin(\/.*)?$/,
    render(async (req) => ({
      title: pageTitle(null),
      description: SITE_DESCRIPTION,
      path: req.path,
      image: DEFAULT_IMAGE,
      card: "summary",
      noindex: true,
    })),
  );

  // Your own profile, anywhere in it, by no name: the app sends you there.
  router.get(
    /^\/me(\/.*)?$/,
    render(async (req) => ({
      title: pageTitle(null),
      description: SITE_DESCRIPTION,
      path: req.path,
      image: DEFAULT_IMAGE,
      card: "summary",
      noindex: true,
    })),
  );

  // The library's first name. The filters live in the query string.
  router.get("/catalogue", (req, res) => {
    const query = req.originalUrl.slice(req.path.length);
    res.redirect(301, `/library${query}`);
  });

  const xml = (res: Response, body: string) => {
    res.type("application/xml").setHeader("Cache-Control", SITEMAP_CACHE);
    if (!production) res.setHeader("X-Robots-Tag", "noindex");
    res.send(body);
  };

  router.get("/robots.txt", (_req, res) => {
    res.type("text/plain").setHeader("Cache-Control", SITEMAP_CACHE);
    res.send(robotsTxt(production));
  });

  router.get("/sitemap.xml", async (_req, res) => {
    const games = await sitemap.countGames();
    xml(
      res,
      sitemapIndex([
        "/sitemaps/pages.xml",
        "/sitemaps/threads.xml",
        "/sitemaps/people.xml",
        "/sitemaps/hubs.xml",
        "/sitemaps/similar.xml",
        "/sitemaps/events.xml",
        ...gamePages(games),
      ]),
    );
  });

  router.get("/sitemaps/hubs.xml", async (_req, res) => {
    xml(res, urlSet(await service.hubPaths()));
  });

  router.get("/sitemaps/similar.xml", async (_req, res) => {
    xml(res, urlSet(similarEntries(await sitemap.similar())));
  });

  router.get("/sitemaps/events.xml", async (_req, res) => {
    xml(res, urlSet([{ path: "/events" }, ...(await service.eventPaths())]));
  });

  router.get("/sitemaps/people.xml", async (_req, res) => {
    xml(res, urlSet(await sitemap.people()));
  });

  router.get("/sitemaps/pages.xml", (_req, res) => {
    xml(res, urlSet(STATIC_PATHS.map((path) => ({ path }))));
  });

  router.get("/sitemaps/threads.xml", async (_req, res) => {
    xml(res, urlSet(threadEntries(await sitemap.threads())));
  });

  router.get("/sitemaps/games-:page.xml", async (req, res) => {
    const page = numericParam(req.params.page);
    if (page === null || page < 1) {
      res.status(404).end();
      return;
    }
    const games = await sitemap.games(
      (page - 1) * GAMES_PER_SITEMAP,
      GAMES_PER_SITEMAP,
    );
    if (games.length === 0) {
      res.status(404).end();
      return;
    }
    xml(res, urlSet(gameEntries(games)));
  });

  /* Last: any other address is no page of ours. The API's paths are left
     out of the pattern itself, not turned away inside it: a route that
     matches them would answer their CORS preflights for the API. */
  router.get(
    NOT_A_PAGE_OF_OURS,
    render(async () => null),
  );

  return router;
};
