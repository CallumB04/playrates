import { Router, type RequestHandler } from "express";
import {
  GameIdParamSchema,
  GameImportSchema,
  GameQuerySchema,
  GameSearchSchema,
} from "@playrates/shared";
import type { z } from "zod";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { GamesService } from "./games.service.js";

interface Deps {
  service: GamesService;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}

export const createGamesRouter = ({
  service,
  requireAuth,
  optionalAuth,
}: Deps): Router => {
  const router = Router();
  // These can reach IGDB, so they get limits of their own.
  const searchLimiter = perMinute("game-search", 30);
  const timesLimiter = perMinute("game-times", 30);

  // "/search" must precede "/:gameId" or it parses as an id
  router.get(
    "/search",
    requireAuth,
    searchLimiter,
    validate({ query: GameSearchSchema }),
    async (req, res) => {
      const { q, remote, ...pagination } = req.valid!.query as z.infer<
        typeof GameSearchSchema
      >;
      res.json(await service.search(q, pagination, remote, req.auth?.userId));
    },
  );

  router.get("/shelves", async (_req, res) => {
    res.json({ data: await service.shelves() });
  });

  router.post(
    "/import",
    requireAuth,
    searchLimiter,
    validate({ body: GameImportSchema }),
    async (req, res) => {
      const { igdbId } = req.valid!.body as z.infer<typeof GameImportSchema>;
      const { game, created } = await service.importByIgdbId(igdbId);
      res.status(created ? 201 : 200).json(game);
    },
  );

  router.get(
    "/",
    optionalAuth,
    validate({ query: GameQuerySchema }),
    async (req, res) => {
      const query = req.valid!.query as z.infer<typeof GameQuerySchema>;
      res.json(await service.list(query, req.auth?.userId));
    },
  );

  router.get(
    "/:gameId",
    optionalAuth,
    validate({ params: GameIdParamSchema }),
    async (req, res) => {
      const { gameId } = req.valid!.params as { gameId: number };
      res.json(await service.getById(gameId, req.auth?.userId));
    },
  );

  router.get(
    "/:gameId/related",
    optionalAuth,
    validate({ params: GameIdParamSchema }),
    async (req, res) => {
      const { gameId } = req.valid!.params as { gameId: number };
      res.json(await service.getRelated(gameId, req.auth?.userId));
    },
  );

  router.get(
    "/:gameId/stats",
    optionalAuth,
    validate({ params: GameIdParamSchema }),
    async (req, res) => {
      const { gameId } = req.valid!.params as { gameId: number };
      res.json(await service.getStats(gameId, req.auth?.userId));
    },
  );

  // Asked by a game's page when the game says its times are pending.
  router.get(
    "/:gameId/time-to-beat",
    optionalAuth,
    timesLimiter,
    validate({ params: GameIdParamSchema }),
    async (req, res) => {
      const { gameId } = req.valid!.params as { gameId: number };
      res.json(await service.timeToBeat(gameId, req.auth?.userId));
    },
  );

  // The pictures a profile can take for its background.
  router.get(
    "/:gameId/backdrops",
    validate({ params: GameIdParamSchema }),
    async (req, res) => {
      const { gameId } = req.valid!.params as { gameId: number };
      res.json(await service.backdrops(gameId));
    },
  );

  return router;
};
