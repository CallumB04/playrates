import { EMAIL_CATEGORY_OF, isGiveawayMilestone } from "@playrates/shared";
import type {
  NotificationDraft,
  NotificationsRepository,
} from "../notifications/notifications.repository.js";

/**
 * The notifications repository, with an email after each raise that has
 * one. Wrapped where the repositories are wired, so the services that
 * raise notifications don't know email exists.
 */
export const withEmails = (
  notifications: NotificationsRepository,
  afterRaise: (draft: NotificationDraft) => void,
): NotificationsRepository => ({
  ...notifications,
  async raise(draft) {
    await notifications.raise(draft);
    if (EMAIL_CATEGORY_OF[draft.kind]) afterRaise(draft);
  },
  async raiseMilestone(userId, kind, dedupeKey, milestone, data) {
    await notifications.raiseMilestone(
      userId,
      kind,
      dedupeKey,
      milestone,
      data,
    );
    // One email for each milestone reached, ever: the key says which.
    afterRaise({
      userId,
      kind,
      data: { ...data, milestone },
      dedupeKey: `${dedupeKey}:${milestone}`,
    });
  },
  /* The first reply of a batch emails, as a reply would; the rest only
     count up in the bell until the thread is opened. */
  async bumpFollowedThread(userId, dedupeKey, data, actorId) {
    const count = await notifications.bumpFollowedThread(
      userId,
      dedupeKey,
      data,
      actorId,
    );
    if (count === 1) {
      afterRaise({
        userId,
        kind: "community_reply",
        actorId,
        data: { ...data, reason: "following" },
        dedupeKey: `${dedupeKey}:${String(data.messageId)}`,
      });
    }
    return count;
  },
  /* The bell counts every friend; an email only at 3, 5, 10 and 25. */
  async bumpGiveawayFriends(userId, eventId, username, data) {
    const count = await notifications.bumpGiveawayFriends(
      userId,
      eventId,
      username,
      data,
    );
    const tickets = Number(data.tickets);
    if (isGiveawayMilestone(tickets)) {
      afterRaise({
        userId,
        kind: "giveaway_friends",
        data,
        dedupeKey: `giveaway:${eventId}:tickets:${tickets}`,
      });
    }
    return count;
  },
});
