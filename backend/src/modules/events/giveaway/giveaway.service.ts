import {
  canSeeProfile,
  eventTiming,
  GIVEAWAY_BOARD_SIZE,
  GIVEAWAY_CLAIM_DAYS,
  GIVEAWAY_FACES,
  GIVEAWAY_PRIZES,
  GIVEAWAY_REMINDER_EMAILS,
  giveawayReminder,
  type AdminGiveaway,
  type AdminGiveawayWinner,
  type GiveawayPerson,
  type GiveawayPrize,
  type GiveawayStanding,
  type GiveawaySummary,
  type GiveawayWinner,
  type NotificationKind,
} from "@playrates/shared";
import { AppError } from "../../../lib/AppError.js";
import type { ProfileRow } from "../../../types/database.types.js";
import type { GiveawayNews } from "../../email/giveaway.templates.js";
import type { NotificationsRepository } from "../../notifications/notifications.repository.js";
import {
  toAccent,
  toProfileVisibility,
} from "../../profiles/profiles.mapper.js";
import type { EventRow, EventsRepository } from "../events.repository.js";
import { NO_CARD, type EventKindPart, type KindCard } from "../kinds.js";
import type {
  GiveawayRepository,
  GiveawayRow,
  GiveawayWinnerRow,
} from "./giveaway.repository.js";

const DAY_MS = 86_400_000;

export interface GiveawayNewsSender {
  broadcastNews(content: GiveawayNews): Promise<unknown>;
  newsRecipientCount(): Promise<number>;
  previewNews(content: GiveawayNews): { subject: string; html: string };
}

interface Deps {
  repo: GiveawayRepository;
  events: Pick<EventsRepository, "findBySlug" | "findById" | "list">;
  people: {
    byIds(ids: string[]): Promise<ProfileRow[]>;
    byUsername(username: string): Promise<ProfileRow | null>;
    adminIds(): Promise<string[]>;
  };
  notifications: Pick<
    NotificationsRepository,
    "raise" | "raiseOnce" | "holdersOf" | "bumpGiveawayFriends"
  >;
  /** Null where nothing is sent: the pages router only reads. */
  news: GiveawayNewsSender | null;
  now?: () => Date;
}

const startKey = (eventId: number) => `giveaway:${eventId}:start`;

const isOpen = (p: ProfileRow) =>
  canSeeProfile(toProfileVisibility(p.profile_visibility), {
    isOwner: false,
    isFriend: false,
  });

/** Their name, and their picture and page only where anyone may see them. */
const toPerson = (p: ProfileRow): GiveawayPerson => {
  const open = isOpen(p);
  return {
    username: p.username,
    avatarUrl: open ? p.avatar_url : null,
    accent: toAccent(open ? p.accent : null),
    open,
  };
};

const UNNAMED: GiveawayPerson = {
  username: null,
  avatarUrl: null,
  accent: toAccent(null),
  open: false,
};

/**
 * Giveaways: the kind's part of an event (its prizes, how many are in it,
 * the leaderboard, and who won), each member's own tickets, telling people
 * about it, and the draw. The draw itself is the database's, so it happens
 * once however many ask.
 */
export const createGiveawayService = ({
  repo,
  events,
  people,
  notifications,
  news,
  now = () => new Date(),
}: Deps) => {
  const inPlay = (row: GiveawayWinnerRow) => row.replaced_at === null;

  /** Drawn by whoever first looks once it's over, so the page never waits
   *  on the hourly job. */
  const winnersOf = async (
    event: EventRow,
    at: Date,
  ): Promise<GiveawayWinnerRow[]> => {
    const over =
      event.published_at !== null &&
      eventTiming({ startsAt: event.starts_at, endsAt: event.ends_at }, at) ===
        "past";
    if (!over) return [];
    const drawn = await repo.winners([event.id]);
    if (drawn.length > 0) return drawn;
    return (await repo.draw(event.id)) ? repo.winners([event.id]) : [];
  };

  const summaryOf = async (
    event: EventRow,
    row: GiveawayRow,
    at: Date,
  ): Promise<GiveawaySummary> => {
    const [totals, all] = await Promise.all([
      repo.totals(event.id),
      winnersOf(event, at),
    ]);
    const winners = all.filter(inPlay);
    const byId = new Map(
      (
        await people.byIds(
          winners.flatMap((w) => (w.user_id ? [w.user_id] : [])),
        )
      ).map((p) => [p.id, p]),
    );
    const wonBy = (prize: GiveawayPrize): GiveawayWinner[] =>
      winners
        .filter((w) => w.prize === prize)
        .map((won) => {
          const profile =
            won.named && won.user_id ? byId.get(won.user_id) : null;
          return {
            person: profile ? toPerson(profile) : UNNAMED,
            friends: won.friends,
          };
        });
    // As it stood when it was drawn: someone leaving since changes nothing.
    const drawn = all.at(-1);
    return {
      drawPrize: row.draw_prize,
      invitePrize: row.invite_prize,
      entrants: drawn?.entrants ?? totals.entrants,
      tickets: drawn?.total_tickets ?? null,
      drawnAt: winners[0]?.drawn_at ?? null,
      winners: { draw: wonBy("draw")[0] ?? null, invites: wonBy("invites") },
    };
  };

  const rowOf = async (eventId: number): Promise<GiveawayRow> => {
    const [row] = await repo.giveaways([eventId]);
    if (!row) throw AppError.notFound("Giveaway");
    return row;
  };

  const eventOf = async (eventId: number): Promise<EventRow> => {
    const event = await events.findById(eventId);
    if (event?.kind !== "giveaway") throw AppError.notFound("Giveaway");
    return event;
  };

  /** What each notification says it's about. */
  const about = (event: EventRow, row: GiveawayRow) => ({
    eventId: event.id,
    slug: event.slug,
    name: event.name,
    drawPrize: row.draw_prize,
    invitePrize: row.invite_prize,
  });

  const newsAbout = (event: EventRow, row: GiveawayRow) => ({
    kind: "giveaway" as const,
    slug: event.slug,
    name: event.name,
    tagline: event.tagline,
    drawPrize: row.draw_prize,
    invitePrize: row.invite_prize,
    endsAt: event.ends_at!,
  });

  const live = async (): Promise<EventRow | null> => {
    const at = now();
    return (
      (await events.list(true)).find(
        (e) =>
          e.kind === "giveaway" &&
          eventTiming({ startsAt: e.starts_at, endsAt: e.ends_at }, at) ===
            "live",
      ) ?? null
    );
  };

  /** You have a ticket: said to someone once, whoever says it first. */
  const ticketDraft = (event: EventRow, row: GiveawayRow, userId: string) => ({
    userId,
    kind: "giveaway_started" as const,
    data: about(event, row),
    dedupeKey: startKey(event.id),
  });

  /** Everyone with a ticket who hasn't been told yet: all of them as it
   *  starts, then whoever has joined since. */
  const untold = async (eventId: number): Promise<string[]> => {
    const [entries, told] = await Promise.all([
      repo.entries(eventId),
      notifications.holdersOf(startKey(eventId)),
    ]);
    const known = new Set(told);
    return entries
      .filter((e) => !e.excluded && !known.has(e.user_id))
      .map((e) => e.user_id);
  };

  const tellTicketHolders = async (event: EventRow, row: GiveawayRow) => {
    const drafts = (await untold(event.id)).map((id) =>
      ticketDraft(event, row, id),
    );
    return drafts.length > 0
      ? (await notifications.raiseOnce(drafts)).length
      : 0;
  };

  const announcedAt = async (eventId: number): Promise<string | null> =>
    (await repo.sends(eventId)).find((s) => s.stage === "start")?.sent_at ??
    null;

  const tellEveryone = async (
    event: EventRow,
    kind: NotificationKind,
    dedupeKey: string,
    data: Record<string, unknown>,
  ) => {
    const entries = await repo.entries(event.id);
    const drafts = entries
      .filter((e) => !e.excluded)
      .map((e) => ({ userId: e.user_id, kind, data, dedupeKey }));
    if (drafts.length > 0) await notifications.raiseOnce(drafts);
  };

  /** Said once, whoever runs it: claimed first, and given back if it
   *  couldn't be, so the next run tries again. */
  const once = async (
    eventId: number,
    stage: string,
    say: () => Promise<void>,
  ): Promise<boolean> => {
    if (!(await repo.claimSend(eventId, stage))) return false;
    try {
      await say();
      return true;
    } catch (error) {
      await repo.releaseSend(eventId, stage);
      throw error;
    }
  };

  const tellWinners = async (event: EventRow, row: GiveawayRow) => {
    for (const winner of (await repo.winners([event.id])).filter(inPlay)) {
      const { user_id: userId, prize } = winner;
      if (!userId) continue;
      await once(event.id, `won:${winner.id}`, () =>
        notifications.raise({
          userId,
          kind: "giveaway_won",
          data: { ...about(event, row), prize },
          dedupeKey: `giveaway:${event.id}:won:${winner.id}`,
        }),
      );
    }
  };

  const part: EventKindPart = {
    async cards(rows, at) {
      const own = new Map(
        (await repo.giveaways(rows.map((e) => e.id))).map((g) => [
          g.event_id,
          g,
        ]),
      );
      const cards = new Map<number, KindCard>();
      for (const event of rows) {
        const row = own.get(event.id);
        if (row) {
          cards.set(event.id, {
            ...NO_CARD,
            giveaway: await summaryOf(event, row, at),
          });
        }
      }
      return cards;
    },

    async detail(event, at) {
      const row = await rowOf(event.id);
      const summary = await summaryOf(event, row, at);
      const [board, entries] = await Promise.all([
        repo.board(event.id, GIVEAWAY_BOARD_SIZE),
        summary.drawnAt ? repo.entries(event.id) : Promise.resolve([]),
      ]);
      // A few over, as some won't be open to everyone.
      const crowd = entries
        .filter((e) => !e.excluded)
        .slice(0, GIVEAWAY_FACES * 3)
        .map((e) => e.user_id);
      const byId = new Map(
        (
          await people.byIds([
            ...new Set([...board.map((b) => b.user_id), ...crowd]),
          ])
        ).map((p) => [p.id, p]),
      );
      return {
        covers: [],
        artworkUrl: null,
        artworks: [],
        awards: null,
        showcase: null,
        giveaway: {
          ...summary,
          board: board.map((b) => {
            const profile = byId.get(b.user_id);
            const seen =
              profile &&
              isOpen(profile) &&
              profile.show_on_leaderboards !== false;
            return {
              rank: b.rank,
              friends: b.friends,
              person: seen ? toPerson(profile) : null,
            };
          }),
          faces: crowd
            .flatMap((id) => {
              const profile = byId.get(id);
              return profile && isOpen(profile) ? [toPerson(profile)] : [];
            })
            // Real pictures before initials.
            .sort((a, b) => Number(!!b.avatarUrl) - Number(!!a.avatarUrl))
            .slice(0, GIVEAWAY_FACES),
        },
      };
    },

    async save(eventId, input) {
      const settings = input.giveaway!;
      const [existing] = await repo.giveaways([eventId]);
      await repo.save({
        event_id: eventId,
        draw_prize: settings.drawPrize,
        invite_prize: settings.invitePrize,
      });
      // Whoever runs the site can't win it, unless they're put back in.
      if (!existing) {
        await repo.exclude(eventId, await people.adminIds(), [
          ...GIVEAWAY_PRIZES,
        ]);
      }
    },

    async forGame() {
      return new Map();
    },
  };

  const adminView = async (eventId: number): Promise<AdminGiveaway> => {
    const [event, row] = await Promise.all([eventOf(eventId), rowOf(eventId)]);
    const [totals, excluded, winners, announced, newsSubscribers, toNotify] =
      await Promise.all([
        repo.totals(eventId),
        repo.excluded(eventId),
        repo.winners([eventId]),
        announcedAt(eventId),
        news?.newsRecipientCount() ?? 0,
        untold(eventId).then((ids) => ids.length),
      ]);
    const names = new Map(
      (
        await people.byIds([
          ...new Set(excluded.map((x) => x.user_id)),
          ...winners.flatMap((w) => (w.user_id ? [w.user_id] : [])),
        ])
      ).map((p) => [p.id, p.username]),
    );
    return {
      tickets: totals.tickets,
      excluded: [...new Set(excluded.map((x) => x.user_id))].flatMap((id) => {
        const username = names.get(id);
        const prizes = excluded
          .filter((x) => x.user_id === id)
          .map((x) => x.prize);
        return username ? [{ username, prizes }] : [];
      }),
      winners: winners.map((w): AdminGiveawayWinner => ({
        id: w.id,
        prize: w.prize,
        username: (w.user_id && names.get(w.user_id)) || null,
        tickets: w.tickets,
        friends: w.friends,
        named: w.named,
        drawnAt: w.drawn_at,
        replacedAt: w.replaced_at,
        redrawFrom: new Date(
          Date.parse(w.drawn_at) + GIVEAWAY_CLAIM_DAYS * DAY_MS,
        ).toISOString(),
      })),
      announcedAt: announced,
      newsSubscribers,
      toNotify,
      email:
        announced || !event.ends_at
          ? null
          : (news?.previewNews({ ...newsAbout(event, row), stage: "start" }) ??
            null),
    };
  };

  /** A winner who holds their prize now. */
  const holderOf = async (eventId: number, winnerId: number) => {
    const holder = (await repo.winners([eventId])).find(
      (w) => w.id === winnerId && inPlay(w),
    );
    if (!holder) throw AppError.notFound("Winner");
    return holder;
  };

  return {
    part,

    /** Your own tickets. Null for anyone without one. */
    async standing(
      userId: string,
      slug: string,
    ): Promise<GiveawayStanding | null> {
      const event = await events.findBySlug(slug);
      if (!event?.published_at || event.kind !== "giveaway") {
        throw AppError.notFound("Event");
      }
      return repo.standing(event.id, userId);
    },

    /** Someone joined with this member's link. Whether a giveaway is on to
     *  tell them so; if not, the usual word goes instead. */
    async friendJoined(userId: string, username: string): Promise<boolean> {
      const event = await live();
      if (!event) return false;
      const standing = await repo.standing(event.id, userId);
      if (!standing || standing.excluded || standing.friends === 0) {
        return false;
      }
      const row = await rowOf(event.id);
      await notifications.bumpGiveawayFriends(userId, event.id, username, {
        ...about(event, row),
        tickets: standing.tickets,
        rank: standing.rank,
        endsAt: event.ends_at,
      });
      return true;
    },

    /** Someone has finished their welcome: the word they'd have had within
     *  the hour is in the bell as it opens for them. */
    async welcomed(userId: string): Promise<void> {
      const event = await live();
      if (!event || !(await announcedAt(event.id))) return;
      const standing = await repo.standing(event.id, userId);
      if (!standing || standing.excluded) return;
      await notifications.raiseOnce([
        ticketDraft(event, await rowOf(event.id), userId),
      ]);
    },

    /**
     * Run hourly. While one's on: a word to whoever has joined since, and
     * the reminder that's due. Once it's over: the draw, the winners, then
     * everyone else. Nothing goes to everyone until an admin has announced
     * it, and nothing goes twice.
     */
    async run(): Promise<{ giveaways: number }> {
      const at = now();
      let said = 0;
      for (const event of await events.list(true)) {
        if (event.kind !== "giveaway" || !event.ends_at) continue;
        const row = await rowOf(event.id);
        const timing = eventTiming(
          { startsAt: event.starts_at, endsAt: event.ends_at },
          at,
        );
        if (timing === "upcoming") continue;
        const announced = await announcedAt(event.id);

        if (timing === "live") {
          if (!announced) continue;
          said += await tellTicketHolders(event, row);
          const days = giveawayReminder(event.ends_at, at);
          if (days === null) continue;
          const reminded = await once(event.id, `left:${days}`, async () => {
            await tellEveryone(
              event,
              "giveaway_ending",
              `giveaway:${event.id}:left:${days}`,
              { ...about(event, row), days, endsAt: event.ends_at },
            );
          });
          if (GIVEAWAY_REMINDER_EMAILS.includes(days)) {
            await once(event.id, `left:${days}:email`, async () => {
              await news?.broadcastNews({
                ...newsAbout(event, row),
                stage: days,
              });
            });
          }
          said += Number(reminded);
          continue;
        }

        if ((await winnersOf(event, at)).length === 0) continue;
        await tellWinners(event, row);
        if (!announced) continue;
        said += Number(
          await once(event.id, "results", () =>
            tellEveryone(
              event,
              "giveaway_results",
              `giveaway:${event.id}:results`,
              about(event, row),
            ),
          ),
        );
      }
      return { giveaways: said };
    },

    /* ------------------------------------------------------------ admin */

    adminView,

    /** Tells every member they have a ticket, and emails those with news
     *  on. Once: the button is gone after. */
    async announce(eventId: number): Promise<AdminGiveaway> {
      const event = await eventOf(eventId);
      const row = await rowOf(eventId);
      const timing = eventTiming(
        { startsAt: event.starts_at, endsAt: event.ends_at },
        now(),
      );
      if (!event.published_at || timing !== "live") {
        throw AppError.validation("Publish it, and wait for it to start");
      }
      // Each claimed alone: an email that fails can be sent again without
      // the bell saying it twice.
      await once(eventId, "start:email", async () => {
        await news?.broadcastNews({ ...newsAbout(event, row), stage: "start" });
      });
      await once(eventId, "start", async () => {
        await tellTicketHolders(event, row);
      });
      return adminView(eventId);
    },

    async setExcluded(
      eventId: number,
      username: string,
      prizes: GiveawayPrize[],
    ): Promise<AdminGiveaway> {
      await rowOf(eventId);
      const profile = await people.byUsername(username);
      if (!profile) throw AppError.notFound("Profile");
      await repo.exclude(eventId, [profile.id], prizes);
      return adminView(eventId);
    },

    /** For a winner who never answered: only once they've had their days. */
    async redraw(eventId: number, winnerId: number): Promise<AdminGiveaway> {
      const event = await eventOf(eventId);
      const holder = await holderOf(eventId, winnerId);
      const from = Date.parse(holder.drawn_at) + GIVEAWAY_CLAIM_DAYS * DAY_MS;
      if (now().getTime() < from) {
        throw AppError.validation(
          `They have ${GIVEAWAY_CLAIM_DAYS} days to answer first`,
        );
      }
      await repo.redraw(eventId, winnerId);
      await tellWinners(event, await rowOf(eventId));
      return adminView(eventId);
    },

    async setNamed(
      eventId: number,
      winnerId: number,
      named: boolean,
    ): Promise<AdminGiveaway> {
      await repo.setNamed((await holderOf(eventId, winnerId)).id, named);
      return adminView(eventId);
    },
  };
};

export type GiveawayService = ReturnType<typeof createGiveawayService>;
