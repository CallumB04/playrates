import { WRAPPED_MIN_GAMES, wrappedYearAt } from "@playrates/shared";
import type {
  NotificationDraft,
  NotificationsRepository,
} from "../notifications/notifications.repository.js";
import type { WrappedRepository } from "./wrapped.repository.js";
import type { AdminRepository } from "../admin/admin.repository.js";
import type { EmailService } from "../email/email.service.js";

/** Only members seen this recently are told. */
export const WRAPPED_READY_ACTIVE_DAYS = 90;
/** Raised this many at a time, so a big year doesn't outlive one request. */
export const WRAPPED_READY_BATCH = 500;

const DAY_MS = 24 * 60 * 60 * 1000;

/** One per member and year, so the daily run never tells anyone twice. */
export const wrappedReadyKey = (year: number): string => `wrapped:${year}`;

/** Where the year's broadcast is remembered, so it goes once. */
export const wrappedBroadcastKey = (year: number): string =>
  `wrapped_broadcast:${year}`;

/**
 * Tells members their Wrapped is ready, on each day it's offered: a bell
 * for each one eligible, raised once ever per key, and one news broadcast
 * a year. The broadcast isn't per member, so it's outside the daily email
 * cap and reaches everyone with news on.
 */
export const createWrappedReady = (
  repo: Pick<WrappedRepository, "readyMembers" | "siteYear">,
  notifications: Pick<NotificationsRepository, "raiseOnce">,
  settings: Pick<AdminRepository, "getSetting" | "setSetting">,
  emails: Pick<EmailService, "broadcastNews">,
) => ({
  async announce(now = new Date()): Promise<{
    year: number | null;
    members: number;
    raised: number;
    emailed: boolean;
  }> {
    const year = wrappedYearAt(now);
    if (year === null) return { year, members: 0, raised: 0, emailed: false };

    const since = new Date(now.getTime() - WRAPPED_READY_ACTIVE_DAYS * DAY_MS);
    const members = await repo.readyMembers(
      year,
      since.toISOString(),
      WRAPPED_MIN_GAMES,
    );
    let raised = 0;
    for (let i = 0; i < members.length; i += WRAPPED_READY_BATCH) {
      const drafts: NotificationDraft[] = members
        .slice(i, i + WRAPPED_READY_BATCH)
        .map((userId) => ({
          userId,
          kind: "wrapped_ready",
          data: { year },
          dedupeKey: wrappedReadyKey(year),
        }));
      raised += (await notifications.raiseOnce(drafts)).length;
    }

    // After the bells, so anyone the email brings in finds theirs waiting.
    let emailed = false;
    const key = wrappedBroadcastKey(year);
    if ((await settings.getSetting(key)) === null) {
      // Remembered only once it went: without Resend it tries again tomorrow.
      const site = await repo.siteYear(year);
      ({ emailed } = await emails.broadcastNews({
        kind: "wrapped",
        year,
        site,
      }));
      if (emailed) await settings.setSetting(key, now.toISOString());
    }
    return { year, members: members.length, raised, emailed };
  },
});

export type WrappedReady = ReturnType<typeof createWrappedReady>;
