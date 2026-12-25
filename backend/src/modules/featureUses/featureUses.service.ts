import { isWrappedYear, type FeatureUse } from "@playrates/shared";
import type { Logger } from "../../lib/logger.js";
import type { AdminRepository } from "../admin/admin.repository.js";
import type { ProfileGate } from "../profiles/profileGate.js";
import { isWrappedPublished } from "../wrapped/wrapped.ready.js";
import type { FeatureUsesRepository } from "./featureUses.repository.js";

export const createFeatureUsesService = ({
  repo,
  gate,
  settings,
  logger,
}: {
  repo: FeatureUsesRepository;
  gate: ProfileGate;
  settings: Pick<AdminRepository, "getSetting">;
  logger: Pick<Logger, "error">;
}) => ({
  async used(userId: string, use: FeatureUse): Promise<void> {
    if (use.feature === "pick") {
      await repo.record({ userId, kind: "pick_used" });
      return;
    }
    // An admin looking one over before it's out isn't someone opening it.
    if (
      !isWrappedYear(use.year, new Date()) ||
      !(await isWrappedPublished(settings, use.year))
    ) {
      return;
    }
    const owner = await gate(use.username, userId);
    await repo.record({
      userId,
      kind: "wrapped_opened",
      subjectId: owner.id,
      data: { year: use.year },
    });
  },

  /** The games are in by now, so this never fails the import. */
  async imported(
    userId: string,
    source: "steam" | "spreadsheet",
    { added, updated }: { added: number; updated: number },
  ): Promise<void> {
    if (added + updated === 0) return;
    try {
      await repo.record({
        userId,
        kind: "import_finished",
        data: { source, added, updated },
      });
    } catch (error) {
      logger.error({ err: error }, "import not kept in the activity log");
    }
  },
});

export type FeatureUsesService = ReturnType<typeof createFeatureUsesService>;
