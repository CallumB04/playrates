import { Router, type RequestHandler } from "express";
import { FollowUpSchema, type FollowUpInput } from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { FollowUpsService } from "./followUps.service.js";

/** Mounted at /me/follow-ups. */
export const createMyFollowUpsRouter = ({
  service,
  requireAuth,
}: {
  service: Pick<FollowUpsService, "offer">;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();
  router.post(
    "/",
    requireAuth,
    perMinute("follow-ups", 60),
    validate({ body: FollowUpSchema }),
    async (req, res) => {
      const userId = req.auth?.userId;
      if (!userId) throw AppError.unauthorized();
      res.json(await service.offer(userId, req.valid!.body as FollowUpInput));
    },
  );
  return router;
};
