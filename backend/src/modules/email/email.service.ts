import type { SiteWrapped } from "../wrapped/wrapped.mapper.js";
import {
  EMAIL_CATEGORY_OF,
  EMAIL_LIMITS,
  emailAllowed,
  emailScopeLabel,
  resolveEmailPrefs,
  type AdminEmailMessagesQuery,
  type EmailScope,
  type EmailStats,
  type UnsubscribeStatus,
} from "@playrates/shared";
import { errorText } from "../../lib/errorText.js";
import { AppError } from "../../lib/AppError.js";
import type { Defer } from "../../lib/afterResponse.js";
import type { Logger } from "../../lib/logger.js";
import type { MemberEmailRow } from "../../types/database.types.js";
import type { NotificationDraft } from "../notifications/notifications.repository.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import type { SendActivity } from "./email.activity.js";
import type { NewsAudience } from "./email.audience.js";
import {
  eventEmail,
  groupWishlistReleases,
  planReconcile,
} from "./email.events.js";
import {
  FIRST_FORTNIGHT_PER_DAY,
  fortnightPick,
} from "./email.firstFortnight.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { EmailRepository, NewEmailMessage } from "./email.repository.js";
import { emailStatsStart, toEmailStats } from "./email.stats.js";
import {
  RESEND_BATCH_MAX,
  type EmailMessage,
  type EmailSender,
} from "./email.sender.js";
import {
  announcementEmail,
  firstFortnightEmail,
  patchNotesEmail,
  wrappedNewsEmail,
  welcomeEmail,
  wishlistReleaseEmail,
  type EmailLinks,
  type FortnightThing,
  type RenderedEmail,
} from "./email.templates.js";
import { readUnsubscribeToken, signUnsubscribeToken } from "./email.tokens.js";
import {
  deliveryOf,
  verifySvixSignature,
  type ContactEvent,
  type SvixHeaders,
} from "./email.webhook.js";

export interface EmailSettings {
  /** Where links in emails point. */
  site: string;
  /** Where emails' own pictures and fonts load from; the live site unless
   *  set, which only a local stack does. */
  assets?: string;
  /** The API as a mail app reaches it, for one-click unsubscribe. */
  api: string;
  signingSecret?: string;
  webhookSecret?: string;
}

/** A news email, before it's rendered for whoever it goes to. */
export type NewsContent =
  | {
      kind: "announcement";
      tone: Parameters<typeof announcementEmail>[0]["tone"];
      title: string;
      body: string;
      link: string | null;
    }
  | {
      kind: "patch_notes";
      subject: string;
      title: string | null;
      doc: Parameters<typeof patchNotesEmail>[0]["doc"];
      note?: Parameters<typeof patchNotesEmail>[0]["note"];
      link: string;
    }
  | { kind: "wrapped"; year: number; site: SiteWrapped };

export interface EmailServiceDeps {
  repo: EmailRepository;
  profiles: Pick<ProfilesRepository, "findById">;
  games: Pick<GamesRepository, "findByIds">;
  sender: EmailSender;
  /** Null where there is no Resend segment: the local stack, tests. */
  audience: NewsAudience | null;
  /** Null without Resend: the local stack, tests. */
  activity: SendActivity | null;
  settings: EmailSettings;
  logger: Logger;
  /** Runs work after the response; awaited in tests. */
  defer: Defer;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** A notification resurfaced within a day is the same news. */
const EVENT_WINDOW_MS = DAY_MS;
/** Resend's placeholder for its own unsubscribe link in a broadcast. */
const RESEND_UNSUBSCRIBE = "{{{RESEND_UNSUBSCRIBE_URL}}}";

/** An email, and the member it's for. */
interface Outgoing {
  userId: string | null;
  message: EmailMessage;
}

/** One member's email, waiting to be claimed under `ref`. */
interface Queued extends Outgoing {
  userId: string;
  ref: string;
}

/** What a log row can say beyond who, what and how it went. */
type LogExtra = Pick<NewEmailMessage, "resendId" | "broadcastId" | "detail">;

const byRef = (items: Queued[]): Map<string, Queued[]> => {
  const groups = new Map<string, Queued[]>();
  for (const item of items) {
    groups.set(item.ref, [...(groups.get(item.ref) ?? []), item]);
  }
  return groups;
};

const renderNews = (content: NewsContent, links: EmailLinks): RenderedEmail =>
  content.kind === "announcement"
    ? announcementEmail(content, links)
    : content.kind === "wrapped"
      ? wrappedNewsEmail(content, links)
      : patchNotesEmail(content, links);

export const createEmailService = ({
  repo,
  profiles,
  games,
  sender,
  audience,
  activity,
  settings,
  logger,
  defer,
}: EmailServiceDeps) => {
  const settingsUrl = `${settings.site}/settings?section=emails`;

  /** A scene from the game, for the email about someone's review of it: its
   *  banner, never the link preview's art, which is often a logo. A game with
   *  sexual content keeps to its cover, as an inbox is read anywhere, and an
   *  email is never held up for a picture. */
  const sceneFrom = async (gameId: number): Promise<string | null> => {
    try {
      const [game] = await games.findByIds([gameId]);
      return game && !game.has_sexual_content ? game.banner_url : null;
    } catch (error) {
      logger.warn({ err: error }, "email: no art for a game");
      return null;
    }
  };

  /** A member's links and one-click headers for a scope. Null without a
   *  signing secret: nothing goes out that can't be stopped. */
  const addressed = (
    userId: string,
    scope: EmailScope,
  ): { links: EmailLinks; headers: Record<string, string> } | null => {
    if (!settings.signingSecret) {
      logger.warn("EMAIL_SIGNING_SECRET is not set: email not sent");
      return null;
    }
    const token = signUnsubscribeToken(settings.signingSecret, {
      userId,
      scope,
    });
    return {
      links: {
        site: settings.site,
        assets: settings.assets,
        unsubscribe: `${settings.site}/unsubscribe?t=${token}`,
        settings: settingsUrl,
      },
      headers: {
        "List-Unsubscribe": `<${settings.api}/email/unsubscribe?t=${token}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    };
  };

  const message = (
    to: string,
    email: RenderedEmail,
    headers?: Record<string, string>,
  ): EmailMessage => ({ to, ...email, ...(headers ? { headers } : {}) });

  /** Who each email went to. A log that can't be written mustn't stop
   *  the email, so it only warns. */
  const logEach = async (
    kind: string,
    items: Outgoing[],
    status: NewEmailMessage["status"],
    extra: (i: number) => LogExtra = () => ({}),
  ) => {
    await repo
      .logMessages(
        items.map((item, i) => ({
          userId: item.userId,
          to: item.message.to,
          kind,
          subject: item.message.subject,
          status,
          ...extra(i),
        })),
      )
      .catch((error: unknown) =>
        logger.warn({ err: error, kind }, "email: recipients not logged"),
      );
  };

  /**
   * Sends what the day's cap leaves room for of these, in order, and logs
   * it, turned-away ones included. How many went. A null cap is for the
   * admin's own test, which is one email and shouldn't be refused.
   */
  const sendCounted = async (
    kind: string,
    items: Outgoing[],
    cap: number | null = EMAIL_LIMITS.cap,
  ): Promise<number> => {
    if (items.length === 0) return 0;
    const { id, granted } = await repo.takeSlots({
      kind,
      count: items.length,
      cap,
      transactional: true,
    });
    if (granted < items.length) {
      logger.warn(
        { kind, capped: items.length - granted },
        "email: daily cap reached",
      );
      await logEach(kind, items.slice(granted), "capped");
    }
    if (granted === 0) return 0;
    const going = items.slice(0, granted);
    let ids: (string | null)[];
    try {
      ids = await sender.send(going.map((item) => item.message));
    } catch (error) {
      if (id !== null) {
        await repo.markFailed(id, errorText(error)).catch(() => undefined);
      }
      await logEach(kind, going, "failed", () => ({
        detail: errorText(error),
      }));
      throw error;
    }
    await logEach(kind, going, "sent", (i) => ({ resendId: ids[i] ?? null }));
    return granted;
  };

  /**
   * Claims each member's email under its ref, once ever, and sends what
   * was claimed in batches. What the cap or a failure stops is given back,
   * so a later run can send it. How many went.
   */
  const sendOnce = async (kind: string, items: Queued[]): Promise<number> => {
    const queued: Queued[] = [];
    for (const [ref, group] of byRef(items)) {
      // Claimed together, in one statement rather than one a member.
      const claimed = new Set(
        await repo.claimOnce(
          group.map((i) => i.userId),
          kind,
          ref,
        ),
      );
      queued.push(...group.filter((i) => claimed.has(i.userId)));
    }
    const giveBack = async (rest: Queued[]) => {
      for (const [ref, group] of byRef(rest)) {
        await repo.releaseMany(
          group.map((i) => i.userId),
          kind,
          ref,
        );
      }
    };

    let sent = 0;
    for (let i = 0; i < queued.length; i += RESEND_BATCH_MAX) {
      const chunk = queued.slice(i, i + RESEND_BATCH_MAX);
      let went: number;
      try {
        went = await sendCounted(kind, chunk);
      } catch (error) {
        await giveBack(queued.slice(i));
        logger.error({ err: error, kind, sent }, "email: batch send failed");
        break;
      }
      sent += went;
      if (went < chunk.length) {
        // The cap's reached. Given back, as for a failure.
        await giveBack(queued.slice(i + went));
        break;
      }
    }
    return sent;
  };

  /** Keeps the audience in step with one member, where there is one. */
  const syncContact = async (userId: string): Promise<void> => {
    if (!audience) return;
    const [member] = await repo.memberEmails([userId]);
    if (!member) return;
    await audience.upsertContact(
      member.email,
      emailAllowed(resolveEmailPrefs(member.email_prefs), "news"),
    );
  };

  const newsRecipients = async (): Promise<MemberEmailRow[]> =>
    (await repo.memberEmails(null)).filter((m) =>
      emailAllowed(resolveEmailPrefs(m.email_prefs), "news"),
    );

  /** A broadcast doesn't touch the daily allowance, but is logged with
   *  everything else for the admin, and who it went to with it. */
  const logBroadcast = async (
    kind: string,
    recipients: Outgoing[],
    broadcastId: string | null,
  ) => {
    if (recipients.length === 0) return;
    await repo
      .takeSlots({
        kind,
        count: recipients.length,
        cap: null,
        transactional: false,
      })
      .catch((error: unknown) =>
        logger.warn({ err: error }, "email: broadcast not logged"),
      );
    await logEach(kind, recipients, "sent", () => ({ broadcastId }));
  };

  const later = (what: string, work: () => Promise<unknown>) =>
    defer(
      work().catch((error: unknown) => {
        logger.error({ err: error }, `email: ${what} failed`);
      }),
    );

  const claimFor = (token: string) => {
    const claim = settings.signingSecret
      ? readUnsubscribeToken(settings.signingSecret, token)
      : null;
    if (!claim) throw AppError.badRequest("That unsubscribe link isn’t valid");
    return claim;
  };

  const status = (
    scope: EmailScope,
    stored: Record<string, boolean>,
  ): UnsubscribeStatus => ({
    scope,
    label: emailScopeLabel(scope),
    on: resolveEmailPrefs(stored)[scope],
  });

  const service = {
    /** The email for a notification just raised, if it has one and its
     *  member wants it. */
    async sendEvent(draft: NotificationDraft): Promise<boolean> {
      const category = EMAIL_CATEGORY_OF[draft.kind];
      if (!category) return false;
      const [member] = await repo.memberEmails([draft.userId]);
      if (!member) return false;
      if (!emailAllowed(resolveEmailPrefs(member.email_prefs), category)) {
        return false;
      }
      const target = addressed(draft.userId, category);
      if (!target) return false;
      // Not a word about an adult game to someone who hasn't chosen them;
      // the bell keeps its place.
      if (
        draft.data?.adult === true &&
        !(await profiles.findById(draft.userId))?.show_sexual_content
      ) {
        return false;
      }

      const actor = draft.actorId
        ? await profiles.findById(draft.actorId)
        : null;
      const data = draft.data ?? {};
      const gameId = Number(data.gameId);
      const art =
        draft.kind === "review_upvote_milestone" && gameId
          ? await sceneFrom(gameId)
          : null;
      const email = eventEmail(
        draft.kind,
        art ? { ...data, artUrl: art } : data,
        { username: member.username, avatar_url: null },
        actor,
        target.links,
      );
      if (!email) return false;

      const ref = draft.dedupeKey ?? `${draft.kind}:${Date.now()}`;
      // A milestone is reached once; taking a vote back and giving it again
      // shouldn't send it twice, however far apart.
      const window = category === "milestones" ? null : EVENT_WINDOW_MS;
      if (!(await repo.claim(draft.userId, draft.kind, ref, window))) {
        return false;
      }
      let sent: number;
      try {
        sent = await sendCounted(draft.kind, [
          {
            userId: draft.userId,
            message: message(member.email, email, target.headers),
          },
        ]);
      } catch (error) {
        await repo.release(draft.userId, draft.kind, ref);
        throw error;
      }
      if (sent === 0) await repo.release(draft.userId, draft.kind, ref);
      return sent > 0;
    },

    /** Once, ever, when a member first finishes setting up. */
    async sendWelcome(userId: string): Promise<boolean> {
      const [member] = await repo.memberEmails([userId]);
      if (!member) return false;
      // No switch of its own, but "all" off still means nothing.
      if (!resolveEmailPrefs(member.email_prefs).all) return false;
      const target = addressed(userId, "all");
      if (!target) return false;
      const profile = await profiles.findById(userId);
      if (!(await repo.claim(userId, "welcome", "welcome", null))) return false;
      let sent: number;
      try {
        sent = await sendCounted("welcome", [
          {
            userId,
            message: message(
              member.email,
              welcomeEmail(
                {
                  username: member.username,
                  firstName: profile?.first_name ?? null,
                },
                target.links,
              ),
              target.headers,
            ),
          },
        ]);
      } catch (error) {
        await repo.release(userId, "welcome", "welcome");
        throw error;
      }
      if (sent === 0) await repo.release(userId, "welcome", "welcome");
      return sent > 0;
    },

    /** Everyone with a wishlisted game out on `day` (YYYY-MM-DD), one
     *  email each however many games. Safe to run twice. */
    async sendWishlistReleases(day: string): Promise<{ sent: number }> {
      const byUser = groupWishlistReleases(await repo.wishlistReleasesOn(day));
      if (byUser.size === 0) return { sent: 0 };
      const members = await repo.memberEmails([...byUser.keys()]);

      const wanted = members.filter(
        (m) =>
          byUser.has(m.id) &&
          emailAllowed(resolveEmailPrefs(m.email_prefs), "wishlist_releases"),
      );
      // Nothing with an unsubscribe link goes out without a way to sign it.
      if (
        wanted.length === 0 ||
        !addressed(wanted[0]!.id, "wishlist_releases")
      ) {
        return { sent: 0 };
      }
      const sent = await sendOnce(
        "wishlist_release",
        wanted.map((member) => {
          const target = addressed(member.id, "wishlist_releases")!;
          return {
            userId: member.id,
            ref: day,
            message: message(
              member.email,
              wishlistReleaseEmail(
                { games: byUser.get(member.id)!, username: member.username },
                target.links,
              ),
              target.headers,
            ),
          };
        }),
      );
      return { sent };
    },

    /** The reminders the nudge job just put in the bell, to those who
     *  asked for them by email. Each goes once per member and period, so
     *  the daily run can pass them all again. */
    async sendReminders(
      drafts: NotificationDraft[],
    ): Promise<{ sent: number }> {
      const wanted = drafts.filter(
        (d) => EMAIL_CATEGORY_OF[d.kind] === "reminders",
      );
      if (wanted.length === 0) return { sent: 0 };
      const members = new Map(
        (await repo.memberEmails([...new Set(wanted.map((d) => d.userId))]))
          .filter((m) =>
            emailAllowed(resolveEmailPrefs(m.email_prefs), "reminders"),
          )
          .map((m) => [m.id, m]),
      );

      let sent = 0;
      for (const kind of ["streak_at_risk"] as const) {
        const items: Queued[] = [];
        for (const draft of wanted) {
          const member = members.get(draft.userId);
          if (draft.kind !== kind || !member) continue;
          const target = addressed(member.id, "reminders");
          if (!target) return { sent };
          const email = eventEmail(
            kind,
            draft.data ?? {},
            { username: member.username, avatar_url: null },
            null,
            target.links,
          );
          if (!email) continue;
          items.push({
            userId: member.id,
            ref: draft.dedupeKey ?? kind,
            message: message(member.email, email, target.headers),
          });
        }
        sent += await sendOnce(kind, items);
      }
      return { sent };
    },

    /**
     * The emails of someone's first two weeks, to those who ticked for them.
     * Only so many a day, the longest here first; the rest are still due
     * tomorrow. What the cap or a failure stops is given back, and so are
     * they. Safe to run twice.
     */
    async sendFirstFortnight(now = new Date()): Promise<{ sent: number }> {
      const since = new Date(now.getTime() - DAY_MS / 2).toISOString();
      const [due, already] = await Promise.all([
        repo.firstFortnight(now.toISOString()),
        repo.sentTo("first_fortnight", since),
      ]);
      const picked = due
        .flatMap((member) => {
          const pick = fortnightPick(member);
          return pick ? [{ member, pick }] : [];
        })
        .slice(0, Math.max(0, FIRST_FORTNIGHT_PER_DAY - already.length));
      const ids = picked.flatMap(({ pick }) =>
        "gameId" in pick ? [pick.gameId] : [],
      );
      const byId = new Map(
        (ids.length > 0 ? await games.findByIds([...new Set(ids)]) : []).map(
          (game) => [game.id, game],
        ),
      );

      const items: Queued[] = [];
      for (const { member, pick } of picked) {
        const target = addressed(member.user_id, "tips");
        if (!target) return { sent: 0 };
        let thing: FortnightThing;
        if ("gameId" in pick) {
          const game = byId.get(pick.gameId);
          if (!game) continue;
          thing = {
            kind: pick.kind,
            game: {
              id: game.id,
              title: game.title,
              coverUrl: game.box_art_url ?? game.cover_url,
            },
          };
        } else thing = pick;
        items.push({
          userId: member.user_id,
          ref: member.stage,
          message: message(
            member.email,
            firstFortnightEmail(
              {
                username: member.username,
                thing,
                last: member.stage === "day_14",
              },
              target.links,
            ),
            target.headers,
          ),
        });
      }
      return { sent: await sendOnce("first_fortnight", items) };
    },

    syncContact,

    async removeContact(email: string): Promise<void> {
      await audience?.removeContact(email);
    },

    /**
     * Brings the audience into line with members: adds the ones who want
     * news, unsubscribes the ones who don't, removes the ones who've gone.
     * At most `limit` writes, and none after `deadline`, so a big backfill
     * spreads over several days' runs rather than outliving the function.
     */
    async reconcileAudience({
      limit,
      deadline,
    }: {
      limit: number;
      deadline: number;
    }): Promise<{
      upserted: number;
      removed: number;
      newsOff: number;
      pending: number;
    }> {
      const done = { upserted: 0, removed: 0, newsOff: 0, pending: 0 };
      if (!audience) return done;
      const [members, contacts] = await Promise.all([
        repo.memberEmails(null),
        audience.listContacts(),
      ]);
      const plan = planReconcile(members, contacts);

      for (const id of plan.newsOff) {
        const member = members.find((m) => m.id === id)!;
        await repo.setPrefs(id, { ...member.email_prefs, news: false });
        done.newsOff += 1;
      }
      let writes = 0;
      const room = () => writes < limit && Date.now() < deadline;
      for (const { email, subscribed } of plan.upsert) {
        if (!room()) break;
        await audience.upsertContact(email, subscribed);
        writes += 1;
        done.upserted += 1;
      }
      for (const email of plan.remove) {
        if (!room()) break;
        await audience.removeContact(email);
        writes += 1;
        done.removed += 1;
      }
      done.pending =
        plan.upsert.length + plan.remove.length - done.upserted - done.removed;
      return done;
    },

    /** Every member with a confirmed address, and whether they get news. */
    async newsAudience(): Promise<
      { id: string; username: string; news: boolean }[]
    > {
      return (await repo.memberEmails(null)).map((m) => ({
        id: m.id,
        username: m.username,
        news: emailAllowed(resolveEmailPrefs(m.email_prefs), "news"),
      }));
    },

    /** The members sent an email of this kind since then. */
    sentTo: (kind: string, since: string) => repo.sentTo(kind, since),

    /** How many a news email would reach now. */
    async newsRecipientCount(): Promise<number> {
      return (await newsRecipients()).length;
    },

    /**
     * A news email to everyone who wants it. Through a Resend broadcast
     * where there's a segment; on the local stack, one by one to the mail
     * viewer, as the broadcast would have reached each. Whether it went,
     * and the broadcast's id.
     */
    async broadcastNews(
      content: NewsContent,
    ): Promise<{ emailed: boolean; broadcastId: string | null }> {
      if (audience) {
        const email = renderNews(content, {
          site: settings.site,
          assets: settings.assets,
          unsubscribe: RESEND_UNSUBSCRIBE,
          settings: settingsUrl,
        });
        // Read first: once it has gone, nothing may fail and have it resent.
        const recipients = await newsRecipients();
        const broadcastId = await audience.broadcast({
          name: email.subject,
          ...email,
        });
        await logBroadcast(
          content.kind,
          recipients.map((member) => ({
            userId: member.id,
            message: { to: member.email, ...email },
          })),
          broadcastId,
        );
        return { emailed: true, broadcastId };
      }
      if (sender.name !== "mailpit") {
        logger.warn("RESEND_SEGMENT_ID is not set: news email not sent");
        return { emailed: false, broadcastId: null };
      }
      const items: Outgoing[] = [];
      for (const member of await newsRecipients()) {
        const target = addressed(member.id, "news");
        if (!target) return { emailed: false, broadcastId: null };
        items.push({
          userId: member.id,
          message: message(
            member.email,
            renderNews(content, target.links),
            target.headers,
          ),
        });
      }
      await sender.send(items.map((item) => item.message));
      await logBroadcast(content.kind, items, null);
      return { emailed: true, broadcastId: null };
    },

    /** The same news email, to one address only: the admin's proof. Its
     *  way out goes to Settings, as there's no broadcast behind it. */
    async sendNewsTest(
      content: NewsContent,
      to: string,
      userId: string | null = null,
    ): Promise<void> {
      await sendCounted(
        "news_test",
        [
          {
            userId,
            message: message(
              to,
              renderNews(content, {
                site: settings.site,
                assets: settings.assets,
                unsubscribe: settingsUrl,
                settings: settingsUrl,
              }),
            ),
          },
        ],
        null,
      );
    },

    /** Who was emailed what, and whether it arrived, for the admin. */
    messages: (query: AdminEmailMessagesQuery) => repo.messages(query),

    /** How email is going, for the admin. Resend not answering only
     *  leaves its own figures out. */
    async stats(now = new Date()): Promise<EmailStats> {
      const [days, window, resend, subscribers] = await Promise.all([
        repo.sendTotals(emailStatsStart(now)),
        repo.sendTotals(new Date(now.getTime() - DAY_MS).toISOString()),
        activity
          ? activity
              .since(new Date(now.getTime() - DAY_MS))
              .catch((error: unknown) => {
                logger.warn(
                  { err: error },
                  "email: couldn’t read Resend’s sends",
                );
                return null;
              })
          : null,
        newsRecipients(),
      ]);
      return toEmailStats({
        days,
        window,
        resend,
        newsSubscribers: subscribers.length,
        now,
      });
    },

    async unsubscribeStatus(token: string): Promise<UnsubscribeStatus> {
      const { userId, scope } = claimFor(token);
      const row = await profiles.findById(userId);
      if (!row) throw AppError.notFound("Account");
      return status(scope, row.email_prefs ?? {});
    },

    /** Turns the token's switch on or off, as its link or its undo asks.
     *  `widen` acts on "all" instead, with any of the member's tokens: the
     *  unsubscribe page's "Turn off all emails", and its undo. */
    async setByToken(
      token: string,
      on: boolean,
      widen?: "all",
    ): Promise<UnsubscribeStatus> {
      const claim = claimFor(token);
      const { userId } = claim;
      const scope: EmailScope = widen ?? claim.scope;
      const row = await profiles.findById(userId);
      if (!row) throw AppError.notFound("Account");
      const prefs = { ...(row.email_prefs ?? {}), [scope]: on };
      await repo.setPrefs(userId, prefs);
      if (scope === "news" || scope === "all") {
        later("contact sync", () => syncContact(userId));
      }
      return status(scope, prefs);
    },

    /**
     * Resend's webhook. An email event moves that email on in the log; one
     * that isn't PlayRates' own (an account email) changes nothing.
     * Someone who unsubscribes through a broadcast's own
     * link has their news switch turned off, so Settings says what Resend
     * does. Only when news was on: the contact also updates when we
     * unsubscribe it ourselves, for "all" off, and that mustn't flip news.
     * False for a delivery that isn't Resend's.
     */
    async handleWebhook(headers: SvixHeaders, body: Buffer): Promise<boolean> {
      if (!settings.webhookSecret) return false;
      if (!verifySvixSignature(settings.webhookSecret, headers, body))
        return false;
      let event: ContactEvent;
      try {
        event = JSON.parse(body.toString("utf8")) as ContactEvent;
      } catch {
        return true;
      }
      const delivery = deliveryOf(event);
      if (delivery) {
        await repo.recordEvent(delivery);
        return true;
      }
      const email = event.data?.email;
      if (
        event.type !== "contact.updated" ||
        event.data?.unsubscribed !== true ||
        typeof email !== "string"
      ) {
        return true;
      }
      const userId = await repo.memberIdByEmail(email);
      const row = userId ? await profiles.findById(userId) : null;
      if (!row) return true;
      if (emailAllowed(resolveEmailPrefs(row.email_prefs), "news")) {
        await repo.setPrefs(row.id, {
          ...(row.email_prefs ?? {}),
          news: false,
        });
      }
      return true;
    },

    /* After the response: none of these may fail or slow what caused it. */

    afterRaise(draft: NotificationDraft): void {
      if (!EMAIL_CATEGORY_OF[draft.kind]) return;
      later(draft.kind, () => service.sendEvent(draft));
    },

    afterRaiseOnce(drafts: NotificationDraft[]): void {
      later("reminders", () => service.sendReminders(drafts));
    },

    afterOnboarding(userId: string): void {
      later("welcome", async () => {
        await service.sendWelcome(userId);
        await syncContact(userId);
      });
    },

    afterPrefsChange(userId: string): void {
      later("contact sync", () => syncContact(userId));
    },

    afterAccountDeleted(email: string): void {
      later("contact removal", () => service.removeContact(email));
    },
  };

  return service;
};

export type EmailService = ReturnType<typeof createEmailService>;
