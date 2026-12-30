import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import { gaming25NudgeKey } from "../notifications/notifications.mapper.js";
import type { Gaming25Repository } from "./gaming25.repository.js";

/** Now and then, the bell asks whether a Gaming 25 is due a change. When
 *  is record_gaming_25_play's to say. */
export const createGaming25Nudge =
  (
    repo: Pick<Gaming25Repository, "recordPlay">,
    notifications: Pick<NotificationsRepository, "raise">,
  ) =>
  async (userId: string, gameId: number, logId: number): Promise<void> => {
    const games = await repo.recordPlay(userId, gameId, logId);
    if (games === null) return;
    await notifications.raise({
      userId,
      kind: "gaming_25_nudge",
      data: { games },
      dedupeKey: gaming25NudgeKey,
    });
  };
