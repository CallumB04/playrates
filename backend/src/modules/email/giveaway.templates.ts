import {
  EMAIL_COLOURS as C,
  EMAIL_HEADING,
  EMAIL_SANS as SANS,
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  emailStrong,
  escapeHtml,
  eventPath,
  GIVEAWAY_CLAIM_DAYS,
  GIVEAWAY_INVITE,
  giftCard,
  giveawayEnds,
  giveawayReminderTitle,
  type GiveawayPrize,
  type GiveawayReminder,
  CONTACT_EMAIL,
} from "@playrates/shared";
import {
  build,
  type EmailLinks,
  type RenderedEmail,
} from "./email.templates.js";

/** News of a giveaway, the same for everyone it goes to. */
export interface GiveawayNews {
  kind: "giveaway";
  slug: string;
  name: string;
  /** The event's own line, which opens the first email. */
  tagline: string;
  drawPrize: number;
  invitePrize: number;
  endsAt: string;
  /** As it starts, or so many days from the end. */
  stage: "start" | GiveawayReminder;
}

const INVITE = GIVEAWAY_INVITE;
const card = giftCard;
const ordinal = (n: number) => {
  const tail = n % 100 > 10 && n % 100 < 14 ? 0 : n % 10;
  return `${n}${["th", "st", "nd", "rd"][tail] ?? "th"}`;
};

/** One of the two prizes: what it is, and how it's won. */
const prize = (n: number, name: string, how: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;"><tr><td class="pr-panel" bgcolor="${C.panel}" style="background-color:${C.panel};border-radius:16px;padding:20px 24px;"><p class="pr-link" style="margin:0;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;color:${C.iris};">Giveaway ${n}</p><p class="pr-ink" style="margin:4px 0 0;font-family:${EMAIL_HEADING};font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.02em;color:${C.ink};">${name}</p><p class="pr-body" style="margin:6px 0 0;font-family:${SANS};font-size:16px;line-height:24px;color:${C.body};">${how}</p></td></tr></table>`;

/** Opens on the page with the invite already up. */
const inviteHref = (links: EmailLinks, slug: string) =>
  `${links.site}${eventPath(slug)}?invite=1`;

export const giveawayNewsEmail = (
  data: GiveawayNews,
  links: EmailLinks,
): RenderedEmail => {
  const starting = data.stage === "start";
  const href = inviteHref(links, data.slug);
  const ends = `The giveaway ends on ${giveawayEnds(data.endsAt)}.`;
  const title =
    data.stage === "start" ? data.name : giveawayReminderTitle(data.stage);
  const lead = starting
    ? data.tagline || "Everyone on PlayRates has a ticket."
    : `${ends} You already have a ticket, and every friend who joins PlayRates with your link is another.`;
  const first = starting
    ? "Picked at random from every ticket. You already have one."
    : "Picked at random from every ticket.";
  const second =
    "Goes to whoever has the most friends invited during the giveaway.";
  const invite =
    "Every friend who joins PlayRates with your link is another ticket.";
  return build({
    scope: "news",
    links,
    subject: starting
      ? `You have a ticket to our ${data.name}`
      : `${data.name}: ${title.toLowerCase()}`,
    preview: `Win a ${card(data.drawPrize)}, or a ${card(data.invitePrize)}.`,
    hero: "giveaway",
    title,
    body: [
      emailParagraph(escapeHtml(lead)),
      prize(1, card(data.drawPrize), first),
      prize(2, card(data.invitePrize), second),
      `<div style="padding:16px 0 0;">${starting ? emailParagraph(emailStrong(invite)) : ""}${emailButton(escapeHtml(href), INVITE)}</div>`,
      emailNote(
        starting
          ? escapeHtml(ends)
          : "You can invite as many friends as you like.",
      ),
    ].join("\n"),
    lines: [
      lead,
      "",
      `Giveaway 1: ${card(data.drawPrize)}. ${first}`,
      `Giveaway 2: ${card(data.invitePrize)}. ${second}`,
      "",
      ...(starting ? [invite, ""] : []),
      `${INVITE}: ${href}`,
      "",
      starting ? ends : "You can invite as many friends as you like.",
    ],
  });
};

/** Three, five, ten or twenty-five tickets: how they're doing. */
export const giveawayTicketsEmail = (
  data: {
    tickets: number;
    rank: number | null;
    slug: string;
    name: string;
    drawPrize: number;
    invitePrize: number;
    endsAt: string;
  },
  links: EmailLinks,
): RenderedEmail => {
  const friends = data.tickets - 1;
  const href = `${links.site}${eventPath(data.slug)}`;
  const title = `You have ${data.tickets} tickets`;
  const joined = `${friends} friends have joined PlayRates with your link.`;
  const place = data.rank
    ? `You’re ${ordinal(data.rank)} for most friends invited.`
    : "";
  const cards = [
    `Each ticket is a chance at the ${card(data.drawPrize)}.`,
    `The ${card(data.invitePrize)} goes to whoever has invited the most friends.`,
  ].join(" ");
  const ends = `The giveaway ends on ${giveawayEnds(data.endsAt)}.`;
  return build({
    scope: "gifts_invites",
    links,
    subject: `${title} in our ${data.name}`,
    preview: [joined, place].filter(Boolean).join(" "),
    hero: "giveaway",
    title,
    body: [
      emailParagraph(
        [joined, place && emailStrong(place)].filter(Boolean).join(" "),
      ),
      emailParagraph(cards),
      emailButton(escapeHtml(href), "See your tickets"),
      emailNote(escapeHtml(ends)),
    ].join("\n"),
    lines: [
      [joined, place].filter(Boolean).join(" "),
      cards,
      "",
      `See your tickets: ${href}`,
      "",
      ends,
    ],
  });
};

export const giveawayWonEmail = (
  data: {
    prize: GiveawayPrize;
    slug: string;
    name: string;
    drawPrize: number;
    invitePrize: number;
  },
  links: EmailLinks,
): RenderedEmail => {
  const amount = data.prize === "draw" ? data.drawPrize : data.invitePrize;
  const title = `You won a ${card(amount)}`;
  const why =
    data.prize === "draw"
      ? `Your ticket was picked in our ${data.name}.`
      : `You invited the most friends in our ${data.name}.`;
  const reply = (contact: string) =>
    `To get it, email ${contact} from this address within ${GIVEAWAY_CLAIM_DAYS} days and tell us which country your Steam account is in. After that we’ll have to pick someone else.`;
  const never =
    "We’ll never ask for a password, a payment or your Steam login.";
  return build({
    scope: "gifts_invites",
    links,
    subject: title,
    preview: why,
    hero: "giveaway",
    title,
    body: [
      emailParagraph(escapeHtml(why)),
      emailParagraph(
        reply(emailLink(`mailto:${CONTACT_EMAIL}`, CONTACT_EMAIL)),
      ),
      emailButton(
        `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("I won the giveaway")}`,
        "Claim your gift card",
      ),
      emailNote(never),
    ].join("\n"),
    lines: [
      why,
      "",
      reply(CONTACT_EMAIL),
      "",
      never,
      "",
      `The giveaway: ${links.site}${eventPath(data.slug)}`,
    ],
  });
};
