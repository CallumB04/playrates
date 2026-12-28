import { Router, type RequestHandler } from "express";
import {
  FriendQuerySchema,
  FriendRequestSchema,
  PaginationSchema,
  UserIdSchema,
  UsernameParamSchema,
} from "@playrates/shared";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import type { FriendsService } from "./friends.service.js";

interface Deps {
  service: FriendsService;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}

const callerId = (req: Parameters<RequestHandler>[0]): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

/** Mounted at /me/friends. */
export const createMyFriendsRouter = ({
  service,
  requireAuth,
}: Deps): Router => {
  const router = Router();
  router.use(requireAuth);

  router.get("/", validate({ query: FriendQuerySchema }), async (req, res) => {
    const { status } = req.valid!.query as z.infer<typeof FriendQuerySchema>;
    res.json({ data: await service.listForUser(callerId(req), status) });
  });

  router.get("/matches", async (req, res) => {
    res.json({ data: await service.tasteMatches(callerId(req)) });
  });

  router.get("/shared", async (req, res) => {
    res.json({ data: await service.sharedPlayers(callerId(req)) });
  });

  router.get("/people", async (req, res) => {
    res.json(await service.peopleLikeYou(callerId(req)));
  });

  router.get("/new", async (req, res) => {
    res.json({ data: await service.newMembers(callerId(req)) });
  });

  // Before "/requests", to match the ordering rule the rest of the file follows.
  router.get(
    "/activity",
    validate({ query: PaginationSchema }),
    async (req, res) => {
      const pagination = req.valid!.query as z.infer<typeof PaginationSchema>;
      res.json(await service.activityFor(callerId(req), pagination));
    },
  );

  router.post(
    "/requests",
    validate({ body: FriendRequestSchema }),
    async (req, res) => {
      const { userId } = req.valid!.body as z.infer<typeof FriendRequestSchema>;
      res.status(201).json(await service.sendRequest(callerId(req), userId));
    },
  );

  router.post(
    "/:userId/accept",
    validate({ params: UserIdSchema }),
    async (req, res) => {
      const { userId } = req.valid!.params as { userId: string };
      res.json(await service.acceptRequest(callerId(req), userId));
    },
  );

  // Decline, cancel and remove: the service tells them apart.
  router.delete(
    "/:userId",
    validate({ params: UserIdSchema }),
    async (req, res) => {
      const { userId } = req.valid!.params as { userId: string };
      await service.removeRelationship(callerId(req), userId);
      res.status(204).end();
    },
  );

  return router;
};

/** Mounted at /me/blocks. */
export const createMyBlocksRouter = ({
  service,
  requireAuth,
}: Deps): Router => {
  const router = Router();
  router.use(requireAuth);
  const blockLimiter = perMinute("block", 20);

  router.get("/", async (req, res) => {
    res.json({ data: await service.listBlocked(callerId(req)) });
  });

  router.post(
    "/",
    blockLimiter,
    validate({ body: FriendRequestSchema }),
    async (req, res) => {
      const { userId } = req.valid!.body as z.infer<typeof FriendRequestSchema>;
      await service.block(callerId(req), userId);
      res.status(204).end();
    },
  );

  router.delete(
    "/:userId",
    blockLimiter,
    validate({ params: UserIdSchema }),
    async (req, res) => {
      const { userId } = req.valid!.params as { userId: string };
      await service.unblock(callerId(req), userId);
      res.status(204).end();
    },
  );

  return router;
};

/** Mounted at /users/:username/friends. */
export const createUserFriendsRouter = ({
  service,
  optionalAuth,
}: Deps): Router => {
  const router = Router({ mergeParams: true });

  router.get(
    "/",
    optionalAuth,
    validate({ params: UsernameParamSchema, query: FriendQuerySchema }),
    async (req, res) => {
      const { username } = req.valid!.params as { username: string };
      const { status } = req.valid!.query as z.infer<typeof FriendQuerySchema>;
      res.json({
        data: await service.listForUsername(username, req.auth?.userId, status),
      });
    },
  );

  return router;
};

const GameIdParamSchema = z.object({
  gameId: z.coerce.number().int().positive(),
});

/** Mounted at /games: who rated a game highly. The same for everyone, so
 *  the CDN can keep it. */
export const createGameFansRouter = ({
  service,
}: Pick<Deps, "service">): Router => {
  const router = Router();
  router.get(
    "/:gameId/fans",
    validate({ params: GameIdParamSchema }),
    async (req, res) => {
      const { gameId } = req.valid!.params as z.infer<typeof GameIdParamSchema>;
      res.json({ data: await service.gameFans(gameId) });
    },
  );
  return router;
};
