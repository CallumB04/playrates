import { Router, type RequestHandler } from "express";
import {
  AdminRangeQuerySchema,
  AdminUserIdParamSchema,
  WelcomeEventSchema,
  type WelcomeEvent,
} from "@playrates/shared";
import type { z } from "zod";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { WelcomeService } from "./welcome.service.js";

/** Mounted at /me/welcome. */
export const createWelcomeRouter = ({
  service,
  requireAuth,
}: {
  service: WelcomeService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();

  router.post(
    "/events",
    requireAuth,
    perMinute("welcome", 60),
    validate({ body: WelcomeEventSchema }),
    async (req, res) => {
      const userId = req.auth?.userId;
      if (!userId) throw AppError.unauthorized();
      await service.record(userId, req.valid!.body as WelcomeEvent);
      res.status(204).end();
    },
  );

  return router;
};

/** Mounted at /admin/welcome, behind the admin gate. */
export const createAdminWelcomeRouter = ({
  service,
}: {
  service: WelcomeService;
}): Router => {
  const router = Router();

  router.get(
    "/",
    validate({ query: AdminRangeQuerySchema }),
    async (req, res) => {
      const { range } = req.valid!.query as z.infer<
        typeof AdminRangeQuerySchema
      >;
      res.json(await service.progress(range));
    },
  );

  router.get(
    "/:id",
    validate({ params: AdminUserIdParamSchema }),
    async (req, res) => {
      const { id } = req.valid!.params as z.infer<
        typeof AdminUserIdParamSchema
      >;
      res.json(await service.oldPath(id));
    },
  );

  return router;
};

/** Mounted at /admin/onboarding, behind the admin gate. */
export const createAdminOnboardingRouter = ({
  service,
}: {
  service: WelcomeService;
}): Router => {
  const router = Router();

  router.get(
    "/",
    validate({ query: AdminRangeQuerySchema }),
    async (req, res) => {
      const { range } = req.valid!.query as z.infer<
        typeof AdminRangeQuerySchema
      >;
      res.json(await service.onboarding(range));
    },
  );

  router.get(
    "/:id",
    validate({ params: AdminUserIdParamSchema }),
    async (req, res) => {
      const { id } = req.valid!.params as z.infer<
        typeof AdminUserIdParamSchema
      >;
      res.json(await service.path(id));
    },
  );

  return router;
};
