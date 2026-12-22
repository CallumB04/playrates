import { Router, type RequestHandler } from "express";
import { z } from "zod";
import {
  AdminGameRequestsQuerySchema,
  CreateGameRequestSchema,
  ResolveGameRequestSchema,
  type AdminGameRequestsQuery,
  type CreateGameRequestInput,
  type ResolveGameRequestInput,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { GameRequestsService } from "./gameRequests.service.js";

const callerId = (req: { auth?: { userId: string } }): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

const RequestIdParamSchema = z.object({
  requestId: z.coerce.number().int().positive(),
});

/** Mounted at /game-requests. */
export const createGameRequestsRouter = ({
  service,
  requireAuth,
}: {
  service: GameRequestsService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();
  const requestLimiter = perMinute("game-request", 5);

  router.post(
    "/",
    requireAuth,
    requestLimiter,
    validate({ body: CreateGameRequestSchema }),
    async (req, res) => {
      const input = req.valid!.body as CreateGameRequestInput;
      res.status(201).json(await service.create(callerId(req), input));
    },
  );

  return router;
};

/** Mounted at /admin/game-requests, behind the admin gate. */
export const createAdminGameRequestsRouter = ({
  service,
}: {
  service: GameRequestsService;
}): Router => {
  const router = Router();

  router.get(
    "/",
    validate({ query: AdminGameRequestsQuerySchema }),
    async (req, res) => {
      const query = req.valid!.query as AdminGameRequestsQuery;
      res.json(await service.list(query));
    },
  );

  router.patch(
    "/:requestId",
    validate({ params: RequestIdParamSchema, body: ResolveGameRequestSchema }),
    async (req, res) => {
      const { requestId } = req.valid!.params as { requestId: number };
      const input = req.valid!.body as ResolveGameRequestInput;
      res.json(await service.resolve(requestId, input));
    },
  );

  return router;
};
