import { Router } from "express";
import { z } from "zod";
import {
  PatchNoteSchema,
  type CommunityMessage,
  type PatchNote,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { validate } from "../../middleware/validate.js";
import type { PatchNoteDraftsRepository } from "./patchNoteDrafts.repository.js";

const DraftIdParamSchema = z.object({
  draftId: z.coerce.number().int().positive(),
});

/**
 * Mounted at /admin/patch-note-drafts, behind the admin gate. Publishing is
 * the only way a draft reaches the patch notes, and it tells nobody: that
 * stays its own button on the entry.
 */
export const createPatchNoteDraftsRouter = ({
  repo,
  post,
}: {
  repo: PatchNoteDraftsRepository;
  /** Puts a note in the patch notes, as that admin. */
  post: (userId: string, note: PatchNote) => Promise<CommunityMessage>;
}): Router => {
  const router = Router();
  const withId = validate({ params: DraftIdParamSchema });
  const withNote = validate({
    params: DraftIdParamSchema,
    body: PatchNoteSchema,
  });
  const idOf = (valid: { params?: unknown }) =>
    (valid.params as z.infer<typeof DraftIdParamSchema>).draftId;

  router.get("/", async (_req, res) => {
    res.json(await repo.list());
  });

  router.post("/", validate({ body: PatchNoteSchema }), async (req, res) => {
    res.status(201).json(await repo.create(req.valid!.body as PatchNote));
  });

  router.put("/:draftId", withNote, async (req, res) => {
    const draft = await repo.update(
      idOf(req.valid!),
      req.valid!.body as PatchNote,
    );
    if (!draft) throw AppError.notFound("Draft");
    res.json(draft);
  });

  router.delete("/:draftId", withId, async (req, res) => {
    if (!(await repo.remove(idOf(req.valid!))))
      throw AppError.notFound("Draft");
    res.status(204).end();
  });

  router.post("/:draftId/publish", withNote, async (req, res) => {
    const note = req.valid!.body as PatchNote;
    const userId = req.auth?.userId;
    if (!userId) throw AppError.unauthorized();
    // Taken first, so two presses can't publish it twice.
    if (!(await repo.remove(idOf(req.valid!))))
      throw AppError.notFound("Draft");
    try {
      res.status(201).json(await post(userId, note));
    } catch (error) {
      await repo.create(note);
      throw error;
    }
  });

  return router;
};
