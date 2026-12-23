import {
  WRAPPED_MIN_GAMES,
  WRAPPED_OPENS_DAY,
  wrappedSeasonAt,
  wrappedYearAt,
  type AdminWrapped,
  type AdminWrappedAudience,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import type { Logger } from "../../lib/logger.js";
import type {
  NotificationDraft,
  NotificationsRepository,
} from "../notifications/notifications.repository.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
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

/** Where an admin's publishing is remembered. Until it's there, a year's
 *  Wrapped is seen by admins alone and nobody is told: each year's may
 *  change, and goes out when it's ready. */
export const wrappedPublishedKey = (year: number): string =>
  `wrapped_published:${year}`;

/** Whether members may see this year's Wrapped. */
export const isWrappedPublished = async (
  settings: Pick<AdminRepository, "getSetting">,
  year: number,
): Promise<boolean> =>
  (await settings.getSetting(wrappedPublishedKey(year))) !== null;

/** Where the year's broadcast is remembered, so it goes once. */
export const wrappedBroadcastKey = (year: number): string =>
  `wrapped_broadcast:${year}`;

export interface Announced {
  year: number | null;
  members: number;
  raised: number;
  emailed: boolean;
}

/**
 * Tells members their Wrapped is ready, once, when an admin publishes it: a
 * bell for each one eligible, and one news broadcast. The evening's run only
 * finishes a publish whose email didn't go. Anyone who becomes eligible later
 * is told as they log the game that does it. The broadcast isn't per
 * member, so it's outside the daily email cap and reaches everyone with
 * news on.
 */
export const createWrappedReady = (
  repo: Pick<WrappedRepository, "readyMembers" | "siteYear" | "forYear">,
  notifications: Pick<NotificationsRepository, "raiseOnce" | "holdersOf">,
  settings: Pick<
    AdminRepository,
    "getSetting" | "setSetting" | "claimSetting" | "clearSetting"
  >,
  emails: Pick<EmailService, "broadcastNews" | "newsAudience" | "sentTo">,
  profiles: Pick<ProfilesRepository, "findById">,
  logger?: Pick<Logger, "error">,
): {
  announce(now?: Date): Promise<Announced>;
  tellIfReady(userId: string, now?: Date): Promise<void>;
  publish(now?: Date): Promise<AdminWrapped>;
  status(now?: Date): Promise<AdminWrapped>;
  audience(now?: Date): Promise<AdminWrappedAudience>;
} => {
  /** Members with a Wrapped to be told of: enough games, and seen lately. */
  const eligible = (year: number, now: Date) =>
    repo.readyMembers(
      year,
      new Date(
        now.getTime() - WRAPPED_READY_ACTIVE_DAYS * DAY_MS,
      ).toISOString(),
      WRAPPED_MIN_GAMES,
    );

  const ready = {
    async announce(now = new Date()): Promise<Announced> {
      const year = wrappedYearAt(now);
      if (year === null) return { year, members: 0, raised: 0, emailed: false };
      if ((await settings.getSetting(wrappedPublishedKey(year))) === null) {
        return { year, members: 0, raised: 0, emailed: false };
      }
      const key = wrappedBroadcastKey(year);
      if ((await settings.getSetting(key)) !== null) {
        return { year, members: 0, raised: 0, emailed: false };
      }

      const members = await eligible(year, now);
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
      const site = await repo.siteYear(year);
      const done = { year, members: members.length, raised };
      // Claimed before it goes, so a publish and the evening's run at once,
      // or the run delivered twice, send one between them. Given back if it
      // didn't go: without Resend it tries again tomorrow.
      if (!(await settings.claimSetting(key, now.toISOString()))) {
        return { ...done, emailed: false };
      }
      let emailed = false;
      try {
        ({ emailed } = await emails.broadcastNews({
          kind: "wrapped",
          year,
          site,
        }));
      } finally {
        if (!emailed) await settings.clearSetting(key);
      }
      return { ...done, emailed };
    },

    /** A bell for one member who has just logged a game, if that gives them
     *  a published Wrapped. Theirs is raised once, however often this asks. */
    async tellIfReady(userId: string, now = new Date()) {
      const year = wrappedYearAt(now);
      if (year === null || !(await isWrappedPublished(settings, year))) return;
      const profile = await profiles.findById(userId);
      if (!profile) return;
      const { gamesLogged } = await repo.forYear(
        userId,
        year,
        profile.show_sexual_content,
      );
      if (gamesLogged < WRAPPED_MIN_GAMES) return;
      await notifications.raiseOnce([
        {
          userId,
          kind: "wrapped_ready",
          data: { year },
          dedupeKey: wrappedReadyKey(year),
        },
      ]);
    },

    /** The admin's publishing: remembered, then announced at once rather
     *  than at the evening's run. Publishing again changes nothing. */
    async publish(now = new Date()) {
      const year = wrappedYearAt(now);
      if (year === null) {
        throw AppError.conflict(
          "conflict",
          "Wrapped can only be published once it’s open.",
        );
      }
      const key = wrappedPublishedKey(year);
      if ((await settings.getSetting(key)) === null) {
        await settings.setSetting(key, now.toISOString());
      }
      // A failed email is logged, not thrown: the bells have gone and the
      // publishing is kept, and the evening's run tries the email again.
      try {
        await ready.announce(now);
      } catch (error) {
        logger?.error({ err: error }, "wrapped: announcing on publish failed");
      }
      return ready.status(now);
    },

    /** This season's Wrapped, or next December's between seasons. */
    async status(now = new Date()): Promise<AdminWrapped> {
      const year = wrappedSeasonAt(now) ?? now.getUTCFullYear();
      const [publishedAt, emailedAt] = await Promise.all([
        settings.getSetting<string>(wrappedPublishedKey(year)),
        settings.getSetting<string>(wrappedBroadcastKey(year)),
      ]);
      return {
        year,
        opensOn: `${year}-12-${String(WRAPPED_OPENS_DAY).padStart(2, "0")}`,
        open: wrappedYearAt(now) === year,
        publishedAt: publishedAt ?? null,
        emailed: emailedAt !== null,
      };
    },

    /** Who publishing tells: by the same rules it uses while the year
     *  waits, and from what was really sent once each part has gone. */
    async audience(now = new Date()): Promise<AdminWrappedAudience> {
      const { year, publishedAt, emailed } = await ready.status(now);
      const [members, told, sent] = await Promise.all([
        emails.newsAudience(),
        publishedAt
          ? notifications.holdersOf(wrappedReadyKey(year))
          : eligible(year, now),
        publishedAt && emailed ? emails.sentTo("wrapped", publishedAt) : null,
      ]);
      const named = (ids: Set<string>) =>
        members
          .filter((m) => ids.has(m.id))
          .map((m) => m.username)
          .sort((a, b) => a.localeCompare(b));
      return {
        members: members.length,
        notified: named(new Set(told)),
        emailed: named(
          new Set(sent ?? members.filter((m) => m.news).map((m) => m.id)),
        ),
      };
    },
  };
  return ready;
};

export type WrappedReady = ReturnType<typeof createWrappedReady>;
