import { Router, type RequestHandler } from "express";
import { FeatureUseSchema, type FeatureUse } from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { FeatureUsesService } from "./featureUses.service.js";

/** Mounted at /me/uses. */
export const createFeatureUsesRouter = ({
  service,
  requireAuth,
}: {
  service: Pick<FeatureUsesService, "used">;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();

  router.post(
    "/",
    requireAuth,
    perMinute("feature-uses", 30),
    validate({ body: FeatureUseSchema }),
    async (req, res) => {
      const userId = req.auth?.userId;
      if (!userId) throw AppError.unauthorized();
      await service.used(userId, req.valid!.body as FeatureUse);
      res.status(204).end();
    },
  );

  return router;
};
