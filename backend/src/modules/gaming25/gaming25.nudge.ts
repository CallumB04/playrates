import { GAMING_25_NUDGE_EVERY } from "@playrates/shared";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import { gaming25NudgeKey } from "../notifications/notifications.mapper.js";
import type { Gaming25Repository } from "./gaming25.repository.js";

/** Five new games since they last changed their Gaming 25, and the bell
 *  asks whether any belongs in it: once at each five, in the one row. */
export const createGaming25Nudge =
  (
    repo: Pick<Gaming25Repository, "recordPlay">,
    notifications: Pick<NotificationsRepository, "raise">,
  ) =>
  async (userId: string, gameId: number, logId: number): Promise<void> => {
    const games = await repo.recordPlay(userId, gameId, logId);
    if (!games || games % GAMING_25_NUDGE_EVERY !== 0) return;
    await notifications.raise({
      userId,
      kind: "gaming_25_nudge",
      data: { games },
      dedupeKey: gaming25NudgeKey,
    });
  };
