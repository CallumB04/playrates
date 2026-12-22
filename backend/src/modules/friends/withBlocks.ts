import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import type { BlocksRepository } from "./blocks.repository.js";

/**
 * The notifications repository, silent between people who have blocked
 * each other: a reply, a reaction or a request from one never reaches the
 * other, whichever service raised it.
 */
export const withBlocks = (
  notifications: NotificationsRepository,
  blocks: Pick<BlocksRepository, "between">,
): NotificationsRepository => {
  const blocked = async (userId: string, actorId?: string | null) =>
    !!actorId && actorId !== userId && (await blocks.between(userId, actorId));

  return {
    ...notifications,
    async raise(draft) {
      if (await blocked(draft.userId, draft.actorId)) return;
      await notifications.raise(draft);
    },
    async bumpFollowedThread(userId, dedupeKey, data, actorId) {
      if (await blocked(userId, actorId)) return 0;
      return notifications.bumpFollowedThread(userId, dedupeKey, data, actorId);
    },
    async raiseOnce(drafts) {
      const allowed = [];
      for (const d of drafts) {
        if (!(await blocked(d.userId, d.actorId))) allowed.push(d);
      }
      return allowed.length > 0 ? notifications.raiseOnce(allowed) : [];
    },
  };
};
