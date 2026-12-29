import { Router, type RequestHandler } from "express";
import {
  AdminEventIdParamSchema,
  AdminGiveawayExcludeSchema,
  AdminGiveawayNamedSchema,
  AdminGiveawayRedrawSchema,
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
      const { username, out } = req.valid!.body as z.infer<
        typeof AdminGiveawayExcludeSchema
      >;
      res.json(await giveaway.setExcluded(idOf(req), username, out));
    },
  );

  router.post(
    "/:eventId/giveaway/redraw",
    validate({ params, body: AdminGiveawayRedrawSchema }),
    async (req, res) => {
      const { prize } = req.valid!.body as z.infer<
        typeof AdminGiveawayRedrawSchema
      >;
      res.json(await giveaway.redraw(idOf(req), prize));
    },
  );

  router.put(
    "/:eventId/giveaway/named",
    validate({ params, body: AdminGiveawayNamedSchema }),
    async (req, res) => {
      const { prize, named } = req.valid!.body as z.infer<
        typeof AdminGiveawayNamedSchema
      >;
      res.json(await giveaway.setNamed(idOf(req), prize, named));
    },
  );

  return router;
};
