import { Router, type RequestHandler } from "express";
import type { z } from "zod";
import { PickPoolQuerySchema } from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { PickNextService } from "./pickNext.service.js";

const callerId = (req: { auth?: { userId: string } }): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

/** Mounted at /me/pick. */
export const createPickNextRouter = ({
  service,
  requireAuth,
}: {
  service: PickNextService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();
  router.use(requireAuth);

  // Reads a whole backlog and up to twelve lists: asked once a popup.
  router.get(
    "/",
    perMinute("pick-pool", 30),
    validate({ query: PickPoolQuerySchema }),
    async (req, res) => {
      const query = req.valid!.query as z.infer<typeof PickPoolQuerySchema>;
      res.json({
        data: await service.pool(callerId(req), {
          backlog: query.backlog ?? true,
          listIds: query.lists ?? [],
        }),
      });
    },
  );

  return router;
};
