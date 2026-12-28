import { Router, type RequestHandler } from "express";
import type { z } from "zod";
import {
  OnboardingBackgroundSchema,
  OnboardingGamesQuerySchema,
  UpdateOnboardingSchema,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { OnboardingService } from "./onboarding.service.js";

const callerId = (req: { auth?: { userId: string } }): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

/** Mounted at /me/onboarding: one member's own way through. */
export const createMyOnboardingRouter = ({
  service,
  requireAuth,
}: {
  service: OnboardingService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    res.json(await service.mine(callerId(req)));
  });

  router.patch(
    "/",
    perMinute("onboarding", 60),
    validate({ body: UpdateOnboardingSchema }),
    async (req, res) => {
      const input = req.valid!.body as z.infer<typeof UpdateOnboardingSchema>;
      res.json(await service.save(callerId(req), input));
    },
  );

  // Can ask IGDB for up to six games' pictures.
  const pictures = perMinute("onboarding-backgrounds", 20);
  router.get("/backgrounds", pictures, async (req, res) => {
    res.json({ data: await service.backgrounds(callerId(req)) });
  });

  router.put(
    "/background",
    pictures,
    validate({ body: OnboardingBackgroundSchema }),
    async (req, res) => {
      const input = req.valid!.body as z.infer<
        typeof OnboardingBackgroundSchema
      >;
      res.json(await service.chooseBackground(callerId(req), input));
    },
  );

  return router;
};

/** Mounted at /onboarding: the games to pick from, the same for everyone. */
export const createOnboardingRouter = ({
  service,
}: {
  service: OnboardingService;
}): Router => {
  const router = Router();
  router.get(
    "/games",
    perMinute("onboarding-games", 60),
    validate({ query: OnboardingGamesQuerySchema }),
    async (req, res) => {
      const { list, genres, page } = req.valid!.query as z.infer<
        typeof OnboardingGamesQuerySchema
      >;
      res.json(await service.games(list, genres ?? [], page));
    },
  );
  return router;
};
