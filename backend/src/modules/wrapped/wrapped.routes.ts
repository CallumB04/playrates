import { Router, type RequestHandler } from "express";
import {
  WrappedImageQuerySchema,
  WrappedParamsSchema,
  WrappedSharingSchema,
  wrappedVersion,
  type WrappedLayout,
  type WrappedSharing,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { redirectToVersion } from "../../lib/imageVersion.js";
import { PICTURE_CACHE } from "../../lib/pictureCache.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import { renderWrapped } from "./wrapped.image.js";
import type { WrappedService } from "./wrapped.service.js";
import { drawn } from "../share/draw.js";

interface Deps {
  service: WrappedService;
  optionalAuth: RequestHandler;
}

type Params = { username: string; year: number };

/** Mounted at /users/:username/wrapped. */
export const createUserWrappedRouter = ({
  service,
  optionalAuth,
}: Deps): Router => {
  const router = Router({ mergeParams: true });

  router.get(
    "/:year",
    optionalAuth,
    validate({ params: WrappedParamsSchema }),
    async (req, res) => {
      const { username, year } = req.valid!.params as Params;
      res.json(await service.forUsername(username, year, req.auth?.userId));
    },
  );

  return router;
};

/** Mounted at /me/wrapped: whether others may see yours. */
export const createMyWrappedRouter = ({
  service,
  requireAuth,
}: {
  service: WrappedService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();

  router.put(
    "/:year/sharing",
    requireAuth,
    perMinute("wrapped-sharing", 30),
    validate({
      params: WrappedParamsSchema.pick({ year: true }),
      body: WrappedSharingSchema,
    }),
    async (req, res) => {
      const { year } = req.valid!.params as { year: number };
      const { shared } = req.valid!.body as WrappedSharing;
      await service.setShared(req.auth!.userId, year, shared);
      res.json({ shared });
    },
  );

  return router;
};

/** Mounted at /wrapped: the picture to post. */
export const createWrappedRouter = ({
  service,
  optionalAuth,
}: Deps): Router => {
  const router = Router();

  // The PNG to keep and post; the JPEG beside it is the link's preview.
  for (const format of ["png", "jpg"] as const) {
    router.get(
      `/:username/:year/image.${format}`,
      perMinute("wrapped-image", 30),
      optionalAuth,
      validate({ params: WrappedParamsSchema, query: WrappedImageQuerySchema }),
      async (req, res) => {
        const { username, year } = req.valid!.params as Params;
        const { layout } = req.valid!.query as { layout: WrappedLayout };
        const shown = await service.publicWrapped(
          username,
          year,
          req.auth?.userId,
        );
        if (!shown) throw AppError.notFound("Wrapped");
        if (
          !shown.preview &&
          redirectToVersion(req, res, wrappedVersion(shown.wrapped))
        ) {
          return;
        }
        const { picture, complete } = await drawn(() =>
          renderWrapped(shown, layout, fetch, format),
        );
        res
          .type(format === "png" ? "png" : "jpeg")
          .setHeader(
            "Cache-Control",
            shown.preview
              ? PICTURE_CACHE.preview
              : !complete
                ? PICTURE_CACHE.incomplete
                : // Never kept for good, versioned or not: its owner may stop
                  // sharing it.
                  PICTURE_CACHE.unversioned,
          )
          // Made to be shown anywhere, not only on the site's own origin.
          .setHeader("Cross-Origin-Resource-Policy", "cross-origin")
          .send(picture);
      },
    );
  }

  return router;
};
