import { Router, type RequestHandler } from "express";
import type { z } from "zod";
import { SheetImportSchema, SheetMatchSchema } from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import type { SheetImportService } from "./sheetImport.service.js";

const callerId = (req: { auth?: { userId: string } }): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

/** Mounted at /me/import/sheet. */
export const createSheetImportRouter = ({
  service,
  requireAuth,
}: {
  service: SheetImportService;
  requireAuth: RequestHandler;
}): Router => {
  const router = Router();
  router.use(requireAuth);

  // A whole sheet is twenty of these at most, asked in turn.
  router.post(
    "/match",
    perMinute("sheet-match", 40),
    validate({ body: SheetMatchSchema }),
    async (req, res) => {
      const { titles } = req.valid!.body as z.infer<typeof SheetMatchSchema>;
      res.json(await service.match(callerId(req), titles));
    },
  );

  router.post(
    "/",
    perMinute("sheet-import", 6),
    validate({ body: SheetImportSchema }),
    async (req, res) => {
      const input = req.valid!.body as z.infer<typeof SheetImportSchema>;
      res.json(await service.import(callerId(req), input));
    },
  );

  return router;
};
