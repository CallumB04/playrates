import { z } from "zod";

/* A giveaway, a kind of event. Every member with a confirmed email has a
   ticket, and another for each friend who joins with their link while it's
   on. One prize is drawn from every ticket; the other goes to whoever
   brought the most friends, or to two of them if they're level. Its name,
   dates, words and prizes are the event's own, so another is made in admin
   and needs nothing here. */

export const GIVEAWAY_PRIZES = ["draw", "invites"] as const;
export type GiveawayPrize = (typeof GIVEAWAY_PRIZES)[number];

/** Someone named on a giveaway's page. A private profile's picture and
 *  link stay out of it; `username` is null for a winner who asked not to be
 *  named, or who has left. */
export interface GiveawayPerson {
  username: string | null;
  avatarUrl: string | null;
  accent: string;
  /** Whether their profile is there for anyone to open. */
  open: boolean;
}

export interface GiveawayWinner {
  person: GiveawayPerson;
  friends: number;
}

/** A line of the leaderboard. Someone whose profile isn't open to everyone
 *  keeps their place without their name. */
export interface GiveawayBoardRow {
  rank: number;
  friends: number;
  person: GiveawayPerson | null;
}

export interface GiveawaySummary {
  /** In whole pounds. */
  drawPrize: number;
  invitePrize: number;
  /** How many people are in the draw. */
  entrants: number;
  /** Everyone's together, once it's drawn: while it's on, a total beside
   *  your own reads as the most you can have. */
  tickets: number | null;
  drawnAt: string | null;
  winners: { draw: GiveawayWinner | null; invites: GiveawayWinner[] };
}

export interface GiveawayDetail extends GiveawaySummary {
  board: GiveawayBoardRow[];
  /** Some of those who were in it, for the wheel: once it's been drawn. */
  faces: GiveawayPerson[];
}

/** One member's own part in it. */
export interface GiveawayStanding {
  tickets: number;
  friends: number;
  /** Where they stand, shared with anyone level; null until they've brought
   *  someone. */
  rank: number | null;
  /** Their line on the leaderboard, which is theirs alone. */
  place: number | null;
  /** Not in the draw. */
  excluded: boolean;
}

export const GIVEAWAY_BOARD_SIZE = 10;
export const GIVEAWAY_FACES = 19;

/** For this long after the draw, the page opens on the wheel, once. */
export const GIVEAWAY_WHEEL_DAYS = 3;

/** How long a winner has to answer before their prize can be drawn again. */
export const GIVEAWAY_CLAIM_DAYS = 7;

/** The ticket counts worth an email. */
export const GIVEAWAY_MILESTONES = [3, 5, 10, 25] as const;
export const isGiveawayMilestone = (tickets: number): boolean =>
  (GIVEAWAY_MILESTONES as readonly number[]).includes(tickets);

/** Days before the end that everyone's reminded, and which are emailed. */
export const GIVEAWAY_REMINDERS = [14, 7, 3, 1] as const;
export type GiveawayReminder = (typeof GIVEAWAY_REMINDERS)[number];
export const GIVEAWAY_REMINDER_EMAILS: readonly GiveawayReminder[] = [7, 1];

const DAY_MS = 86_400_000;

/** The reminder due now, if one is: the latest passed, never one missed. */
export const giveawayReminder = (
  endsAt: string,
  now: Date,
): GiveawayReminder | null => {
  const left = Date.parse(endsAt) - now.getTime();
  if (left <= 0) return null;
  const due = GIVEAWAY_REMINDERS.filter((days) => left <= days * DAY_MS);
  return due.at(-1) ?? null;
};

/** "Wednesday 27 January at 20:00 UK time": one draw, one clock. */
export const giveawayEnds = (endsAt: string): string => {
  const at = new Date(endsAt);
  const uk = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      ...options,
    }).format(at);
  const day = uk({ weekday: "long", day: "numeric", month: "long" });
  return `${day.replace(",", "")} at ${uk({ hour: "2-digit", minute: "2-digit" })} UK time`;
};

export const giveawayReminderTitle = (days: GiveawayReminder): string =>
  ({
    14: "Two weeks left to win",
    7: "One week left to win",
    3: "Three days left to win",
    1: "Last day to win",
  })[days];

export const pounds = (amount: number): string => `£${amount}`;

/** What every giveaway gives away, wherever one is named. */
export const giftCard = (amount: number): string =>
  `${pounds(amount)} Steam gift card`;

/** The one thing to do in it, said the same on every button. */
export const GIVEAWAY_INVITE = "Invite friends for tickets";

/** The rules, short, behind a small button on the page. */
export const giveawayRules = (g: {
  drawPrize: number;
  invitePrize: number;
  startsAt: string;
  endsAt: string;
}): string[] => [
  "Everyone with a PlayRates account and a confirmed email is in, wherever you live. It’s free, and there’s nothing to buy.",
  `You get another ticket for each friend who joins with your link and confirms their email before ${giveawayEnds(g.endsAt)}.`,
  `The winner of the ${giftCard(g.drawPrize)} is picked at random from every ticket when the giveaway ends.`,
  `The ${giftCard(g.invitePrize)} goes to whoever invited the most friends. If two people are level, they each get one. If more are, we pick two of them at random.`,
  "One person can win both.",
  `We’ll email the winners, who have ${GIVEAWAY_CLAIM_DAYS} days to reply. After that we’ll pick someone else.`,
  "Winners’ usernames are shown on this page, even if their profile is private. Tell us if you’d rather yours wasn’t.",
  "If you use Steam outside the UK, we’ll send the closest gift card we can buy in your currency.",
  "Extra accounts made to win don’t count. PlayRates’ own accounts can’t win, and people close to the team can’t win the random draw.",
  "Steam isn’t involved in this giveaway.",
];

/* ----------------------------------------------------------------- admin */

export const AdminGiveawayInputSchema = z
  .object({
    drawPrize: z.number().int().min(1).max(1000),
    invitePrize: z.number().int().min(1).max(1000),
  })
  .strict();

export const AdminGiveawayExcludeSchema = z
  .object({
    username: z.string().trim().min(1).max(60),
    /** Which prizes they can't win: none puts them back in. */
    prizes: z.array(z.enum(GIVEAWAY_PRIZES)).max(GIVEAWAY_PRIZES.length),
  })
  .strict();

export const AdminGiveawayWinnerParamSchema = z.object({
  eventId: z.coerce.number().int().positive(),
  winnerId: z.coerce.number().int().positive(),
});

export const AdminGiveawayNamedSchema = z
  .object({ named: z.boolean() })
  .strict();

export interface AdminGiveawayWinner {
  id: number;
  prize: GiveawayPrize;
  /** Null once they've left. */
  username: string | null;
  tickets: number;
  friends: number;
  named: boolean;
  drawnAt: string;
  /** When it was drawn again, for one who never answered. */
  replacedAt: string | null;
  /** From when it can be. */
  redrawFrom: string;
}

/** What only the admin sees of a giveaway. */
export interface AdminGiveaway {
  /** Everyone's together. */
  tickets: number;
  excluded: { username: string; prizes: GiveawayPrize[] }[];
  /** The latest first, those replaced included. */
  winners: AdminGiveawayWinner[];
  /** When everyone was told it had started; null until they have been. */
  announcedAt: string | null;
  /** How many the news email would reach. */
  newsSubscribers: number;
  /** How many would get the notification: everyone in the draw not yet told. */
  toNotify: number;
  /** The first email as it would go. Null once it has, or with no email. */
  email: { subject: string; html: string } | null;
}
