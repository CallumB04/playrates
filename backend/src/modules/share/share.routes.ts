import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { AppError } from "../../lib/AppError.js";
import { redirectToVersion } from "../../lib/imageVersion.js";
import { PICTURE_CACHE } from "../../lib/pictureCache.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { HubRequest } from "../pages/pages.service.js";
import {
  renderEventCard,
  renderGameCard,
  renderHubCard,
  renderListCard,
  renderProfileCard,
  renderReviewCard,
} from "./cards.js";
import { drawn as drawPicture } from "./draw.js";

const Query = z.object({ v: z.string().max(64).optional() });
const Id = z.object({ id: z.coerce.number().int().positive() });
const Username = z.object({ username: z.string().min(1).max(40) });
const Slug = z.object({ slug: z.string().min(1).max(80) });
const Year = z.object({ year: z.coerce.number().int().min(1900).max(2200) });

interface Cards {
  gameCard(id: number): Promise<Drawn<Parameters<typeof renderGameCard>[0]>>;
  reviewCard(
    id: number,
  ): Promise<Drawn<Parameters<typeof renderReviewCard>[0]>>;
  profileCard(
    username: string,
  ): Promise<Drawn<Parameters<typeof renderProfileCard>[0]>>;
  listCard(id: number): Promise<Drawn<Parameters<typeof renderListCard>[0]>>;
  hubCard(
    asked: HubRequest,
  ): Promise<Drawn<Parameters<typeof renderHubCard>[0]>>;
  eventsCard(): Promise<Drawn<Parameters<typeof renderHubCard>[0]>>;
  eventCard(
    slug: string,
  ): Promise<Drawn<Parameters<typeof renderEventCard>[0]>>;
  topicCard(topic: string): Promise<Drawn<Parameters<typeof renderHubCard>[0]>>;
}
type Drawn<T> = { card: T; version: string } | null;

/**
 * Mounted at /share: the pictures a link to a game, a review, a profile,
 * a list, a hub, an event or a community topic previews with. Asked as nobody, whoever asks, as each
 * travels beyond the site: only what anyone may see gets one.
 */
export const createShareRouter = ({ service }: { service: Cards }): Router => {
  const router = Router();
  const limit = perMinute("share-image", 60);

  const send = async <T>(
    req: Request,
    res: Response,
    drawn: Drawn<T>,
    render: (card: T) => Promise<Buffer>,
  ) => {
    if (!drawn) throw AppError.notFound("Picture");
    if (redirectToVersion(req, res, drawn.version)) return;
    const { picture, complete } = await drawPicture(() => render(drawn.card));
    res
      .type("jpeg")
      .setHeader(
        "Cache-Control",
        !complete
          ? PICTURE_CACHE.incomplete
          : req.query.v
            ? PICTURE_CACHE.versioned
            : PICTURE_CACHE.unversioned,
      )
      // Made to be shown anywhere, not only on the site's own origin.
      .setHeader("Cross-Origin-Resource-Policy", "cross-origin")
      .send(picture);
  };

  router.get(
    "/game/:id.jpg",
    limit,
    validate({ params: Id, query: Query }),
    async (req, res) => {
      const { id } = req.valid!.params as { id: number };
      await send(req, res, await service.gameCard(id), (c) =>
        renderGameCard(c),
      );
    },
  );

  router.get(
    "/review/:id.jpg",
    limit,
    validate({ params: Id, query: Query }),
    async (req, res) => {
      const { id } = req.valid!.params as { id: number };
      await send(req, res, await service.reviewCard(id), (c) =>
        renderReviewCard(c),
      );
    },
  );

  router.get(
    "/profile/:username.jpg",
    limit,
    validate({ params: Username, query: Query }),
    async (req, res) => {
      const { username } = req.valid!.params as { username: string };
      await send(req, res, await service.profileCard(username), (c) =>
        renderProfileCard(c),
      );
    },
  );

  router.get(
    "/list/:id.jpg",
    limit,
    validate({ params: Id, query: Query }),
    async (req, res) => {
      const { id } = req.valid!.params as { id: number };
      await send(req, res, await service.listCard(id), (c) =>
        renderListCard(c),
      );
    },
  );

  // The hubs, at the same paths as their pages.
  const hub = (
    path: string,
    schema: z.ZodType,
    asked: (p: never) => HubRequest,
  ) =>
    router.get(
      path,
      limit,
      validate({ params: schema, query: Query }),
      async (req, res) => {
        await send(
          req,
          res,
          await service.hubCard(asked(req.valid!.params as never)),
          (c) => renderHubCard(c),
        );
      },
    );
  hub("/hub/best/:year.jpg", Year, (p: { year: number }) => ({
    kind: "year",
    year: p.year,
  }));
  hub("/hub/genre/:slug.jpg", Slug, (p: { slug: string }) => ({
    kind: "genre",
    slug: p.slug,
  }));
  hub("/hub/platform/:slug.jpg", Slug, (p: { slug: string }) => ({
    kind: "platform",
    slug: p.slug,
  }));
  hub("/hub/upcoming.jpg", z.object({}), () => ({ kind: "upcoming" }));
  hub("/hub/game/:id/similar.jpg", Id, (p: { id: number }) => ({
    kind: "similar",
    gameId: p.id,
  }));

  router.get(
    "/events.jpg",
    limit,
    validate({ query: Query }),
    async (req, res) => {
      await send(req, res, await service.eventsCard(), (c) => renderHubCard(c));
    },
  );
  router.get(
    "/event/:slug.jpg",
    limit,
    validate({ params: Slug, query: Query }),
    async (req, res) => {
      const { slug } = req.valid!.params as { slug: string };
      await send(req, res, await service.eventCard(slug), (c) =>
        renderEventCard(c),
      );
    },
  );
  router.get(
    "/topic/:slug.jpg",
    limit,
    validate({ params: Slug, query: Query }),
    async (req, res) => {
      const { slug } = req.valid!.params as { slug: string };
      await send(req, res, await service.topicCard(slug), (c) =>
        renderHubCard(c),
      );
    },
  );

  return router;
};
