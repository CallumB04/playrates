import { Router, type RequestHandler } from "express";
import { z } from "zod";
import {
  AdminFeedbackQuerySchema,
  CreateFeedbackSchema,
  MarkFeedbackSchema,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { FeedbackService } from "./feedback.service.js";

const FeedbackIdParamSchema = z.object({
  feedbackId: z.coerce.number().int().positive(),
});

/** Mounted at /feedback. */
export const createFeedbackRouter = ({
  service,
  requireAuth,
}: {
  service: FeedbackService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();

  router.post(
    "/",
    requireAuth,
    perMinute("feedback", 5),
    validate({ body: CreateFeedbackSchema }),
    async (req, res) => {
      const userId = req.auth?.userId;
      if (!userId) throw AppError.unauthorized();
      await service.create(
        userId,
        req.valid!.body as z.output<typeof CreateFeedbackSchema>,
      );
      res.status(201).end();
    },
  );

  return router;
};

/** Mounted at /admin/feedback, behind the admin gate. */
export const createAdminFeedbackRouter = ({
  service,
}: {
  service: FeedbackService;
}): Router => {
  const router = Router();

  router.get(
    "/",
    validate({ query: AdminFeedbackQuerySchema }),
    async (req, res) => {
      res.json(
        await service.list(
          req.valid!.query as z.infer<typeof AdminFeedbackQuerySchema>,
        ),
      );
    },
  );

  router.get("/summary", async (_req, res) => {
    res.json(await service.summary());
  });

  router.patch(
    "/:feedbackId",
    validate({ params: FeedbackIdParamSchema, body: MarkFeedbackSchema }),
    async (req, res) => {
      const { feedbackId } = req.valid!.params as z.infer<
        typeof FeedbackIdParamSchema
      >;
      const { read } = req.valid!.body as z.infer<typeof MarkFeedbackSchema>;
      await service.mark(feedbackId, read);
      res.status(204).end();
    },
  );

  return router;
};
