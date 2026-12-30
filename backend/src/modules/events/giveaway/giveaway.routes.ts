import { Router, type RequestHandler } from "express";
import {
  AdminEventIdParamSchema,
  AdminGiveawayExcludeSchema,
  AdminGiveawayNamedSchema,
  AdminGiveawayWinnerParamSchema,
  EventSlugParamSchema,
} from "@playrates/shared";
import type { z } from "zod";
import { AppError } from "../../../lib/AppError.js";
import { validate } from "../../../middleware/validate.js";
import type { GiveawayService } from "./giveaway.service.js";

/** Mounted at /me/events: your own tickets. */
export const createMyGiveawayRouter = ({
  giveaway,
  requireAuth,
}: {
  giveaway: GiveawayService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();
  router.get(
    "/:slug/tickets",
    requireAuth,
    validate({ params: EventSlugParamSchema }),
    async (req, res) => {
      const userId = req.auth?.userId;
      if (!userId) throw AppError.unauthorized();
      const { slug } = req.valid!.params as z.infer<
        typeof EventSlugParamSchema
      >;
      res.json(await giveaway.standing(userId, slug));
    },
  );
  return router;
};

/** Mounted at /admin/events. Each change answers with the admin's own view
 *  of the giveaway. */
export const createAdminGiveawayRouter = ({
  giveaway,
}: {
  giveaway: GiveawayService;
}): Router => {
  const router = Router();
  const params = AdminEventIdParamSchema;
  const idOf = (req: Parameters<RequestHandler>[0]) =>
    (req.valid!.params as z.infer<typeof params>).eventId;

  router.get("/:eventId/giveaway", validate({ params }), async (req, res) => {
    res.json(await giveaway.adminView(idOf(req)));
  });

  router.post(
    "/:eventId/giveaway/announce",
    validate({ params }),
    async (req, res) => {
      res.json(await giveaway.announce(idOf(req)));
    },
  );

  router.put(
    "/:eventId/giveaway/excluded",
    validate({ params, body: AdminGiveawayExcludeSchema }),
    async (req, res) => {
      const { username, prizes } = req.valid!.body as z.infer<
        typeof AdminGiveawayExcludeSchema
      >;
      res.json(await giveaway.setExcluded(idOf(req), username, prizes));
    },
  );

  const winner = AdminGiveawayWinnerParamSchema;
  router.post(
    "/:eventId/giveaway/winners/:winnerId/redraw",
    validate({ params: winner }),
    async (req, res) => {
      const { eventId, winnerId } = req.valid!.params as z.infer<typeof winner>;
      res.json(await giveaway.redraw(eventId, winnerId));
    },
  );

  router.put(
    "/:eventId/giveaway/winners/:winnerId",
    validate({ params: winner, body: AdminGiveawayNamedSchema }),
    async (req, res) => {
      const { eventId, winnerId } = req.valid!.params as z.infer<typeof winner>;
      const { named } = req.valid!.body as z.infer<
        typeof AdminGiveawayNamedSchema
      >;
      res.json(await giveaway.setNamed(eventId, winnerId, named));
    },
  );

  return router;
};
