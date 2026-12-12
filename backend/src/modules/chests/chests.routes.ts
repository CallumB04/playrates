import { Router, type RequestHandler } from "express";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import type { ChestsService } from "./chests.service.js";

interface Deps {
  service: ChestsService;
  requireAuth: RequestHandler;
}

const callerId = (req: Parameters<RequestHandler>[0]): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

/** Mounted at /me/chest: today's chest, and opening it. */
export const createMyChestRouter = ({ service, requireAuth }: Deps): Router => {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    res.json(await service.today(callerId(req)));
  });

  // Once a day pays; the limit is for a client gone wrong.
  router.post("/open", perMinute("chest-open", 10), async (req, res) => {
    res.json(await service.open(callerId(req)));
  });

  return router;
};
