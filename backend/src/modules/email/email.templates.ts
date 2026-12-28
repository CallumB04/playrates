import type { SiteWrapped } from "../wrapped/wrapped.mapper.js";
import {
  SHOP_ITEMS,
  EMAIL_COLOURS,
  EMAIL_SANS,
  emailButton,
  emailGame,
  emailGames,
  emailGroup,
  emailLayout,
  emailLink,
  emailMessage,
  emailNote,
  emailParagraph,
  emailPerson,
  emailQuote,
  emailStrong,
  emailText,
  escapeHtml,
  parseAnnouncementBody,
  paragraphsOf,
  PATCH_NOTE_GROUP_NAMES,
  WRAPPED_CLOSES_DAY,
  WRAPPED_FIRST_YEAR,
  WRAPPED_MIN_GAMES,
  groupedItems,
  highlightsOf,
  type EmailGame,
  type EmailHero,
  type PatchNote,
  type ReplyReason,
  type AnnouncementTone,
  type EmailScope,
  type RichTextDoc,
} from "@playrates/shared";
import { richTextToEmailHtml, richTextToEmailText } from "./email.richText.js";

/**
 * Every email the API sends, one pure function each. Anything a member or
 * an admin wrote is escaped here; links are absolute, built on `site`.
 *
 * Each follows the same order: who or what it's about, what happened, the
 * one thing to do about it, then the footer. One button, so there is never
 * a choice to make before the click.
 */

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** Where an email's links go: the site, and its two ways out. */
export interface EmailLinks {
  site: string;
  /** The page that turns this email's switch off, or for a broadcast the
   *  provider's own unsubscribe placeholder. */
  unsubscribe: string;
  settings: string;
  /** Where the email's own pictures and fonts load from, when that isn't
   *  the live site: a local stack. */
  assets?: string;
}

const C = EMAIL_COLOURS;
const SANS = EMAIL_SANS;

/** Why each kind of email came, in its footer. */
export const EMAIL_REASONS: Record<EmailScope, string> = {
  all: "You’re getting this because you just joined PlayRates.",
  friend_requests:
    "You’re getting this because you have friend request emails on.",
  replies: "You’re getting this because you have reply emails on.",
  milestones:
    "You’re getting this because you have reaction and love emails on.",
  gifts_invites:
    "You’re getting this because you have gift and invite emails on.",
  wishlist_releases:
    "You’re getting this because you have wishlist release emails on.",
  news: "You’re getting this because you have news emails on.",
  reminders:
    "You’re getting this because you turned on streak reminder emails.",
  tips: "You’re getting this because you asked for tips.",
  digest: "You’re getting this because you have the weekly digest on.",
};

const footerLinks = (scope: EmailScope, links: EmailLinks) => [
  {
    href: links.unsubscribe,
    label: scope === "all" ? "Turn off all emails" : "Turn these off",
  },
  { href: links.settings, label: "Email settings" },
];

/** A title or a name, cut for a subject line. */
const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

const build = ({
  scope,
  links,
  subject,
  preview,
  title,
  hero,
  body,
  lines,
}: {
  scope: EmailScope;
  links: EmailLinks;
  subject: string;
  preview: string;
  /** Plain text: escaped here. */
  title: string;
  hero?: EmailHero;
  /** Trusted HTML, built from the pieces in the shared layout. */
  body: string;
  /** The plain-text version of `body`. */
  lines: string[];
}): RenderedEmail => {
  const footer = footerLinks(scope, links);
  return {
    subject,
    html: emailLayout({
      preview: escapeHtml(preview),
      title: escapeHtml(title),
      hero,
      body,
      reason: EMAIL_REASONS[scope],
      site: links.site,
      assets: links.assets,
      links: footer,
    }),
    text: emailText({
      title,
      lines,
      reason: EMAIL_REASONS[scope],
      links: footer,
    }),
  };
};

const url = (links: EmailLinks, path: string) => `${links.site}${path}`;

/* ------------------------------------------------------- friend request */

export const friendRequestEmail = (
  data: { actor: string; actorAvatar: string | null; recipient: string },
  links: EmailLinks,
): RenderedEmail => {
  const href = url(
    links,
    `/user/${encodeURIComponent(data.recipient)}/friends`,
  );
  const line =
    "Accept it and you’ll see what each other is playing, rating and reviewing.";
  return build({
    scope: "friend_requests",
    links,
    subject: `${data.actor} sent you a friend request`,
    preview: line,
    title: `${data.actor} sent you a friend request`,
    body: [
      emailPerson(data.actor, data.actorAvatar, escapeHtml(line)),
      emailButton(href, "See the request"),
    ].join("\n"),
    lines: [line, "", `See the request: ${href}`],
  });
};

/* ---------------------------------------------------------------- reply */

export const replyEmail = (
  data: {
    actor: string;
    actorAvatar?: string | null;
    threadId: number;
    threadTitle: string;
    messageId: number;
    /** Spoilers already hidden, as the in-app notification has it. */
    excerpt: string;
    /** Why it reached them: as the bell says it. */
    reason?: ReplyReason;
  },
  links: EmailLinks,
): RenderedEmail => {
  const href = url(
    links,
    `/community/thread/${data.threadId}#message-${data.messageId}`,
  );
  const reason = data.reason ?? "reply";
  const did =
    reason === "thread"
      ? "replied in your thread"
      : reason === "conversation"
        ? "also replied in"
        : reason === "following"
          ? "replied in"
          : "replied to you in";
  const title =
    reason === "thread"
      ? `${data.actor} replied in your thread`
      : reason === "conversation"
        ? `${data.actor} also replied`
        : reason === "following"
          ? `${data.actor} replied in a thread you follow`
          : `${data.actor} replied to you`;
  return build({
    scope: "replies",
    links,
    subject: `${data.actor} ${did} ${clip(data.threadTitle, 60)}`,
    preview: data.excerpt || `${title}.`,
    title,
    body: [
      emailMessage({
        name: data.actor,
        avatar: data.actorAvatar ?? null,
        where: `In ${data.threadTitle}`,
        quote: data.excerpt,
      }),
      emailButton(href, "See the reply"),
    ].join("\n"),
    lines: [
      `In ${data.threadTitle}:`,
      ...(data.excerpt ? ["", `"${data.excerpt}"`] : []),
      "",
      `See the reply: ${href}`,
    ],
  });
};

/* ----------------------------------------------------------------- gift */

const NOUNS: Record<string, string> = {
  frame: "frame",
  theme: "card theme",
  font: "name font",
  colour: "name colour",
  reaction: "reaction",
};
const SINGLES: Record<string, string> = {
  slot_showcase: "an extra badge showcase slot",
  slot_pinned_list: "an extra pinned list slot",
  slot_pinned_review: "an extra pinned review slot",
  streak_shield: "a spare streak shield",
};

/** As the shop says it: "the Neon frame". Mirrors the frontend's itemName. */
export const giftItemName = (item: string): string => {
  const def = SHOP_ITEMS.find((i) => i.item === item);
  if (!def) return "something from the shop";
  return SINGLES[item] ?? `the ${def.label} ${NOUNS[def.group] ?? ""}`.trim();
};

/** Where a gift is put to use. Mirrors the frontend's giftPath. */
export const giftPath = (item: string, username: string): string => {
  const profile = `/user/${encodeURIComponent(username)}`;
  if (item === "slot_pinned_review") return `${profile}?edit=pinned_reviews`;
  if (item === "slot_showcase") return `${profile}/badges?edit=showcase`;
  if (item === "slot_pinned_list") return `${profile}?edit=pinned_lists`;
  const group = SHOP_ITEMS.find((i) => i.item === item)?.group;
  if (!group) return "/shop";
  if (group === "shield") return "/progress#streak";
  if (group === "font" || group === "colour") return "/progress#name";
  if (group === "reaction") return "/shop#reaction";
  return `/progress#${group}`;
};

export const giftEmail = (
  data: {
    giver: string;
    giverAvatar: string | null;
    item: string;
    recipient: string;
  },
  links: EmailLinks,
): RenderedEmail => {
  const href = url(links, giftPath(data.item, data.recipient));
  const item = giftItemName(data.item);
  const line = `${data.giver} gifted you ${item}.`;
  return build({
    scope: "gifts_invites",
    links,
    subject: `${data.giver} sent you a gift`,
    preview: `${data.giver} gifted you ${item}.`,
    hero: "gold",
    title: `${data.giver} sent you a gift`,
    body: [
      emailPerson(
        data.giver,
        data.giverAvatar,
        `You’ve got ${emailStrong(escapeHtml(item))}.`,
      ),
      emailButton(href, "Use your gift"),
    ].join("\n"),
    lines: [line, "", `Use your gift: ${href}`],
  });
};

/* -------------------------------------------------------------- invites */

export const inviteJoinedEmail = (
  data: { username: string; xp: number; tokens: number },
  links: EmailLinks,
): RenderedEmail => {
  const href = url(links, `/user/${encodeURIComponent(data.username)}`);
  const reward = `${data.xp} XP and ${data.tokens} tokens`;
  const line = `You’ve earned ${reward}.`;
  return build({
    scope: "gifts_invites",
    links,
    subject: `${data.username} joined PlayRates from your invite`,
    preview: line,
    hero: "gold",
    title: `${data.username} joined from your invite`,
    body: [
      emailParagraph(`You’ve earned ${emailStrong(reward)}.`),
      emailButton(href, "See their profile"),
    ].join("\n"),
    lines: [line, "", `See their profile: ${href}`],
  });
};

export const inviteActiveEmail = (
  data: { username: string; xp: number; tokens: number },
  links: EmailLinks,
): RenderedEmail => {
  const href = url(links, "/progress");
  const reward = `${data.xp} XP and ${data.tokens} tokens`;
  const happened = `${data.username}, who joined from your invite, has played enough games to count.`;
  const line = `${happened} You’ve earned ${reward}.`;
  return build({
    scope: "gifts_invites",
    links,
    subject: `${data.username} got going on PlayRates`,
    preview: `You’ve earned ${reward} for inviting them.`,
    hero: "gold",
    title: `${data.username} got going`,
    body: [
      emailParagraph(
        `${escapeHtml(happened)} You’ve earned ${emailStrong(reward)}.`,
      ),
      emailButton(href, "See your progress"),
    ].join("\n"),
    lines: [line, "", `See your progress: ${href}`],
  });
};

/* ------------------------------------------------------ wishlist release */

export interface ReleasedGame {
  id: number;
  title: string;
  coverUrl: string | null;
}

export const wishlistReleaseEmail = (
  data: { games: ReleasedGame[]; username: string },
  links: EmailLinks,
): RenderedEmail => {
  const single = data.games.length === 1 ? data.games[0] : undefined;
  const gameHref = (g: ReleasedGame) => url(links, `/game/${g.id}`);
  const href = single
    ? gameHref(single)
    : url(
        links,
        `/user/${encodeURIComponent(data.username)}/games?type=wishlist`,
      );
  const label = single ? "See the game" : "See your wishlist";
  const title = single
    ? `${single.title} is out today`
    : `${data.games.length} games on your wishlist are out today`;
  const intro = single
    ? "A game on your wishlist comes out today."
    : "Some games on your wishlist come out today.";
  const game = (g: ReleasedGame): EmailGame => ({
    href: gameHref(g),
    title: g.title,
    cover: g.coverUrl,
  });
  return build({
    scope: "wishlist_releases",
    links,
    subject: title,
    preview: intro,
    title,
    body: [
      single ? emailGame(game(single)) : emailGames(data.games.map(game)),
      emailButton(href, label),
    ].join("\n"),
    lines: [
      intro,
      "",
      ...data.games.map((g) => `${g.title}: ${gameHref(g)}`),
      "",
      `${label}: ${href}`,
    ],
  });
};

/* ------------------------------------------------------- friend accepted */

export const friendAcceptedEmail = (
  data: { actor: string; actorAvatar: string | null },
  links: EmailLinks,
): RenderedEmail => {
  const href = url(links, `/user/${encodeURIComponent(data.actor)}`);
  const title = `${data.actor} accepted your friend request`;
  const line = "See what they’ve been playing.";
  return build({
    scope: "friend_requests",
    links,
    subject: title,
    preview: line,
    title,
    body: [
      emailPerson(data.actor, data.actorAvatar, escapeHtml(line)),
      emailButton(href, "See their profile"),
    ].join("\n"),
    lines: [line, "", `See their profile: ${href}`],
  });
};

/* ----------------------------------------------------------- milestones */

/** What reached a milestone, and where it lives. */
export type MilestoneSubject =
  | {
      kind: "message";
      threadId: number;
      messageId: number;
      threadTitle: string;
      excerpt: string;
    }
  | {
      kind: "review";
      gameId: number;
      reviewId: number;
      gameTitle: string;
      coverUrl?: string | null;
      artUrl?: string | null;
    }
  | { kind: "list"; listId: number; listName: string; username: string }
  | { kind: "gaming25"; username: string };

export const milestoneEmail = (
  data: { milestone: number; subject: MilestoneSubject },
  links: EmailLinks,
): RenderedEmail => {
  const s = data.subject;
  const n = data.milestone;
  const { title, href, label } =
    s.kind === "message"
      ? {
          title: `${n} reactions on your message in ${s.threadTitle}`,
          href: `/community/thread/${s.threadId}#message-${s.messageId}`,
          label: "See your message",
        }
      : s.kind === "review"
        ? {
            title: `${n} reactions on your review of ${s.gameTitle}`,
            href: `/game/${s.gameId}#review-${s.reviewId}`,
            label: "See your review",
          }
        : s.kind === "list"
          ? {
              title: `${n} loves on your list ${s.listName}`,
              href: `/user/${encodeURIComponent(s.username)}/lists/${s.listId}`,
              label: "See your list",
            }
          : {
              title: `${n} loves on your Gaming 25`,
              href: `/user/${encodeURIComponent(s.username)}/gaming-25`,
              label: "See your Gaming 25",
            };
  const link = url(links, href);
  const excerpt = s.kind === "message" ? s.excerpt : "";
  return build({
    scope: "milestones",
    links,
    subject: clip(title, 90),
    preview: excerpt || title,
    hero: "gold",
    title,
    body: [
      s.kind === "review"
        ? emailGame({
            href: link,
            title: s.gameTitle,
            cover: s.coverUrl ?? null,
            art: s.artUrl ?? null,
          })
        : excerpt
          ? emailQuote(escapeHtml(excerpt))
          : "",
      emailButton(link, label),
    ].join("\n"),
    lines: [...(excerpt ? [`"${excerpt}"`, ""] : []), `${label}: ${link}`],
  });
};

/* ------------------------------------------------------------ reminders */

/** The day a period ends on, in the member's own zone: the bell's "by
 *  Monday" means before Monday starts. */
export const endDay = (endsAt: string, zone: string | null): string => {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      timeZone: zone ?? "UTC",
    }).format(new Date(endsAt));
  } catch {
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      timeZone: "UTC",
    }).format(new Date(endsAt));
  }
};

export const streakEmail = (
  data: { weeks: number; shield: boolean; day: string },
  links: EmailLinks,
): RenderedEmail => {
  const title = `Your ${data.weeks} week streak needs something by ${data.day}`;
  const body = data.shield
    ? "If not, a shield will keep it going."
    : "Log, rate, review or post anything to keep it.";
  const href = url(links, "/progress#streak");
  return build({
    scope: "reminders",
    links,
    subject: title,
    preview: body,
    hero: "gold",
    title,
    body: [emailParagraph(body), emailButton(href, "See your streak")].join(
      "\n",
    ),
    lines: [body, "", `See your streak: ${href}`],
  });
};

/* -------------------------------------------------------------- wrapped */

/* The Wrapped pictures' night, kept in both themes: the card is a slide
   from the story, not a panel that follows the reader's theme. */
const NIGHT = {
  ground: "#0f0e12",
  ink: "#f4f2f8",
  soft: "#b9b3c7",
  muted: "#7d778b",
  bar: "#3b2f73",
  peak: "#ffc933",
} as const;
const MONO =
  "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const MONTH_LETTERS = "JFMAMJJASOND";
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const BAR_MAX = 64;
const count = (n: number) => n.toLocaleString("en-GB");

/** The site's year, month by month, the busiest one lit. */
const monthBars = (months: number[]) => {
  const top = Math.max(...months);
  const cells = months
    .map((n, i) => {
      // A month with nothing still gets a sliver, so the row reads as twelve.
      const height = Math.max(3, Math.round((n / top) * BAR_MAX));
      const colour = n === top ? NIGHT.peak : NIGHT.bar;
      return `<td width="8%" valign="bottom" align="center" style="padding:0 2px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="${height}" bgcolor="${colour}" style="height:${height}px;background-color:${colour};border-radius:4px 4px 2px 2px;font-size:0;line-height:0;">&nbsp;</td></tr></table><p style="margin:8px 0 0;font-family:${MONO};font-size:10px;line-height:12px;color:${NIGHT.muted};">${MONTH_LETTERS[i]}</p></td>`;
    })
    .join("");
  return `<table role="presentation" aria-hidden="true" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;"><tr>${cells}</tr></table>`;
};

const nightStat = (value: string, label: string) =>
  `<td valign="top" style="padding:0 18px 0 0;"><p style="margin:0;font-family:${MONO};font-size:22px;line-height:28px;font-weight:600;letter-spacing:-0.02em;color:${NIGHT.ink};">${value}</p><p style="margin:2px 0 0;font-family:${SANS};font-size:12px;line-height:16px;color:${NIGHT.muted};">${label}</p></td>`;

/** Dates are optional, so the year's figures can be a handful of people's.
 *  Under half the members, they aren't the whole site's year. */
const speaksForSite = (site: SiteWrapped) =>
  site.gamesPlayed > 0 && site.members * 2 >= site.totalMembers;

/** Everyone's year on one card: what's true for all who get the email. */
const siteYearCard = (year: number, site: SiteWrapped, links: EmailLinks) => {
  const top = Math.max(...site.months);
  const busiest = top > 0 ? MONTH_NAMES[site.months.indexOf(top)] : null;
  const game = site.topGame;
  const gameHref = game ? url(links, `/game/${game.id}`) : "";
  const gameRow =
    game && game.members > 1
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;"><tr>${
          game.coverUrl && /^https:\/\//.test(game.coverUrl)
            ? `<td width="44" valign="middle" style="padding:18px 14px 0 0;"><a href="${escapeHtml(gameHref)}" target="_blank" style="text-decoration:none;"><img src="${escapeHtml(game.coverUrl)}" width="44" height="62" alt="${escapeHtml(game.title)}" style="display:block;width:44px;height:62px;border:0;border-radius:6px;object-fit:cover;background-color:#2a282f;"></a></td>`
            : ""
        }<td valign="middle" style="padding:18px 0 0;"><p style="margin:0;font-family:${SANS};font-size:12px;line-height:16px;color:${NIGHT.muted};">The game most of you played</p><p style="margin:3px 0 0;font-family:${SANS};font-size:16px;line-height:22px;font-weight:600;"><a href="${escapeHtml(gameHref)}" target="_blank" style="color:${NIGHT.ink};text-decoration:none;">${escapeHtml(game.title)}</a></p><p style="margin:2px 0 0;font-family:${SANS};font-size:13px;line-height:18px;color:${NIGHT.soft};">${count(game.members)} of you played it</p></td></tr></table>`
      : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 28px;"><tr><td bgcolor="${NIGHT.ground}" style="background-color:${NIGHT.ground};border-radius:16px;padding:28px 28px 24px;"><p style="margin:0;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;color:${NIGHT.peak};">PlayRates in ${year}</p><p style="margin:14px 0 0;font-family:${SANS};font-size:64px;line-height:64px;font-weight:800;letter-spacing:-0.04em;color:${NIGHT.ink};">${count(site.hoursPlayed)}</p><p style="margin:8px 0 0;font-family:${SANS};font-size:16px;line-height:22px;font-weight:500;color:${NIGHT.soft};">hours played, between all of you</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;"><tr>${nightStat(count(site.totalMembers), "members")}${nightStat(count(site.gamesPlayed), "games played")}${nightStat(count(site.gamesFinished), "finished")}</tr></table>${monthBars(site.months)}${
    busiest
      ? `<p style="margin:10px 0 0;font-family:${SANS};font-size:13px;line-height:18px;color:${NIGHT.soft};">Busiest month: ${busiest}</p>`
      : ""
  }${gameRow}</td></tr></table>`;
};

/** From the person who made it, set apart from the rest. */
const thankYou = (paragraphs: string[], name: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;"><tr><td class="pr-panel" bgcolor="${C.panel}" style="background-color:${C.panel};border-radius:16px;padding:22px 24px;">${paragraphs
    .map(
      (text) =>
        `<p class="pr-body" style="margin:0 0 12px;font-family:${SANS};font-size:16px;line-height:26px;color:${C.body};">${escapeHtml(text)}</p>`,
    )
    .join(
      "",
    )}<p class="pr-ink" style="margin:4px 0 0;font-family:${SANS};font-size:16px;line-height:22px;font-weight:600;color:${C.ink};">${escapeHtml(name)}</p></td></tr></table>`;

const THANK_YOU = [
  "Thank you for being part of the first couple of months of PlayRates. It started as just a hobby project for me, but it’s turned into a growing community, and I’m so excited to see it keep growing.",
  "I’ve got lots planned for 2027, and I hope you’ll stick around and help me turn PlayRates into a gaming community for everyone.",
  "Merry Christmas, and see you in the new year!",
];

/** One broadcast to everyone with news on, so it says nothing that's
 *  only true of some: no one's own figures, only the whole site's. */
export const wrappedNewsEmail = (
  data: { year: number; site: SiteWrapped },
  links: EmailLinks,
): RenderedEmail => {
  const withSite = speaksForSite(data.site);
  const intro = `See everything you played on PlayRates this year, and share it with your friends.${withSite ? " Here’s how the whole of PlayRates did too." : ""}`;
  const fewer = `Fewer than ${WRAPPED_MIN_GAMES} games started or finished this year? Add those dates to your logs before ${WRAPPED_CLOSES_DAY} January and yours will fill in too.`;
  const href = url(links, "/");
  const { site } = data;
  const first = data.year === WRAPPED_FIRST_YEAR;
  return build({
    scope: "news",
    links,
    subject: `PlayRates Wrapped ${data.year} is ready`,
    preview: intro,
    hero: "ink",
    title: `PlayRates Wrapped ${data.year} is ready`,
    body: [
      emailParagraph(escapeHtml(intro)),
      withSite ? siteYearCard(data.year, site, links) : "",
      first ? thankYou(THANK_YOU, "Callum") : "",
      emailButton(escapeHtml(href), "See your PlayRates Wrapped"),
      emailNote(escapeHtml(fewer)),
    ]
      .filter(Boolean)
      .join("\n"),
    lines: [
      intro,
      "",
      ...(withSite
        ? [
            `PlayRates in ${data.year}: ${count(site.hoursPlayed)} hours played between ${count(site.totalMembers)} members, ${count(site.gamesPlayed)} games played and ${count(site.gamesFinished)} finished.`,
            ...(site.topGame && site.topGame.members > 1
              ? [`The game most of you played: ${site.topGame.title}.`]
              : []),
            "",
          ]
        : []),
      ...(first ? [...THANK_YOU.flatMap((t) => [t, ""]), "Callum", ""] : []),
      `See your PlayRates Wrapped: ${href}`,
      "",
      fewer,
    ],
  });
};

/* -------------------------------------------------------------- welcome */

/** A numbered step: the number on a disc, its link and a line. */
const step = (n: number, href: string, title: string, text: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;"><tr><td width="32" valign="top" style="padding:2px 16px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="pr-avatar" width="32" height="32" align="center" valign="middle" bgcolor="${C.irisSoft}" style="width:32px;height:32px;border-radius:16px;background-color:${C.irisSoft};font-family:'Geist Mono', ui-monospace, Menlo, monospace;font-size:14px;font-weight:600;line-height:32px;color:${C.iris};">${n}</td></tr></table></td><td valign="top"><p style="margin:0;font-family:${SANS};font-size:16px;line-height:24px;font-weight:600;"><a class="pr-ink" href="${href}" target="_blank" style="color:${C.ink};text-decoration:none;">${escapeHtml(title)}</a></p><p class="pr-muted" style="margin:2px 0 0;font-family:${SANS};font-size:14px;line-height:22px;color:${C.quiet};">${escapeHtml(text)}</p></td></tr></table>`;

export const welcomeEmail = (
  data: { username: string; firstName: string | null },
  links: EmailLinks,
): RenderedEmail => {
  const steps = [
    {
      title: "Log the games you’ve played",
      text: "Add what you’ve played and what you want to play.",
      path: "/library",
    },
    {
      title: "Add your friends",
      text: "Find people you know and see what they’re playing.",
      path: "/community",
    },
    {
      title: "Make your Gaming 25",
      text: "Pick a game for each of 25 categories.",
      path: `/user/${encodeURIComponent(data.username)}/gaming-25`,
    },
  ];
  const name = data.firstName?.trim() || data.username;
  const href = url(links, "/library");
  return build({
    scope: "all",
    links,
    subject: "Welcome to PlayRates",
    preview: "Your account is ready. Here’s where to start.",
    title: `Welcome to PlayRates, ${name}`,
    body: [
      emailParagraph("Your account is ready. Three things to try first:"),
      ...steps.map((s, i) => step(i + 1, url(links, s.path), s.title, s.text)),
      emailButton(href, "Log your first games"),
    ].join("\n"),
    lines: [
      "Your account is ready. Three things to try first:",
      "",
      ...steps.flatMap((s, i) => [
        `${i + 1}. ${s.title}: ${url(links, s.path)}`,
        `   ${s.text}`,
      ]),
    ],
  });
};

/* ------------------------------------------------------- first fortnight */

/** What an email of someone's first two weeks is about. */
export type FortnightThing =
  | { kind: "question" | "carry_on" | "log" | "backlog" }
  | { kind: "rate" | "spin"; games: number }
  | { kind: "wishlist" | "suggestion"; game: ReleasedGame };

/** Where the welcome is picked up again. */
const WELCOME_PATH = "/welcome";

const fortnightCopy = (
  thing: FortnightThing,
  username: string,
): { title: string; line: string; path: string; label: string } => {
  const shelf = (type: string) =>
    `/user/${encodeURIComponent(username)}/games?type=${type}`;
  switch (thing.kind) {
    case "question":
      return {
        title: "What brings you to PlayRates?",
        line: "Log games you’ve played, sort out your backlog or find something new. Pick one and we’ll start there.",
        path: WELCOME_PATH,
        label: "Pick one",
      };
    case "carry_on":
      return {
        title: "Carry on where you left off",
        line: "Your place is saved, and there are only a few steps.",
        path: WELCOME_PATH,
        label: "Carry on",
      };
    case "rate":
      return {
        title: "What did you think of them?",
        line:
          thing.games === 1
            ? "One of your games doesn’t have a rating yet."
            : `${thing.games} of your games don’t have a rating yet.`,
        path: shelf("played"),
        label: "Rate your games",
      };
    case "log":
      return {
        title: "What else have you played?",
        line: "Old favourites count too.",
        path: "/library",
        label: "Add a game",
      };
    case "spin":
      return {
        title: "Can’t decide what to play?",
        line:
          thing.games === 1
            ? "There’s a game waiting in your backlog."
            : `Let us pick one of the ${thing.games} games in your backlog.`,
        path: shelf("backlog"),
        label: thing.games === 1 ? "See your backlog" : "Pick my next game",
      };
    case "backlog":
      return {
        title: "What are you meaning to play?",
        line: "Add the games to your backlog, and we’ll pick one when you can’t decide.",
        path: "/library",
        label: "Add a game",
      };
    case "wishlist":
      return {
        title: `Have you played ${thing.game.title} yet?`,
        line: "It’s on your wishlist.",
        path: `/game/${thing.game.id}`,
        label: "See the game",
      };
    case "suggestion":
      return {
        title: `Have you played ${thing.game.title}?`,
        line: "We think you might like it.",
        path: `/game/${thing.game.id}`,
        label: "See the game",
      };
  }
};

export const firstFortnightEmail = (
  data: {
    username: string;
    thing: FortnightThing;
    /** The fourteenth day's, after which there are no more. */
    last?: boolean;
  },
  links: EmailLinks,
): RenderedEmail => {
  const { title, line, path, label } = fortnightCopy(data.thing, data.username);
  const href = url(links, path);
  const goodbye = "This is the last of these emails.";
  return build({
    scope: "tips",
    links,
    subject: title,
    preview: line,
    title,
    body: [
      emailParagraph(escapeHtml(line)),
      ...("game" in data.thing
        ? [
            emailGame({
              href,
              title: data.thing.game.title,
              cover: data.thing.game.coverUrl,
            }),
          ]
        : []),
      emailButton(href, label),
      ...(data.last ? [emailNote(goodbye)] : []),
    ].join("\n"),
    lines: [line, "", `${label}: ${href}`, ...(data.last ? ["", goodbye] : [])],
  });
};

/* --------------------------------------------------------- announcement */

const absolute = (links: EmailLinks, href: string) =>
  href.startsWith("/") ? `${links.site}${href}` : href;

export const announcementEmail = (
  data: {
    tone: AnnouncementTone;
    title: string;
    body: string;
    link: string | null;
  },
  links: EmailLinks,
): RenderedEmail => {
  const parts = parseAnnouncementBody(data.body);
  // Escaped before line breaks become <br>, so a break can't open a tag.
  const html = parts
    .map((p) => {
      const text = escapeHtml(p.text).replace(/\n/g, "<br>");
      return p.href
        ? emailLink(escapeHtml(absolute(links, p.href)), text)
        : text;
    })
    .join("");
  const text = parts
    .map((p) => (p.href ? `${p.text} (${absolute(links, p.href)})` : p.text))
    .join("");
  const href = data.link ? absolute(links, data.link) : null;
  return build({
    scope: "news",
    links,
    subject: data.title,
    preview: parts
      .map((p) => p.text)
      .join("")
      .slice(0, 120),
    title: data.title,
    body: [
      emailParagraph(html),
      href ? emailButton(escapeHtml(href), "Open PlayRates") : "",
    ].join("\n"),
    lines: [text, ...(href ? ["", `Open PlayRates: ${href}`] : [])],
  });
};

/* ---------------------------------------------------------- patch notes */

/** The best of a release, a panel for each kind of change, linked where one
 *  has a page. The rest are a press away. */
const patchNoteHtml = (note: PatchNote, links: EmailLinks): string =>
  [
    ...paragraphsOf(note.intro).map((p) => emailParagraph(escapeHtml(p))),
    ...groupedItems(highlightsOf(note.items)).map(({ kind, items }) =>
      emailGroup(
        PATCH_NOTE_GROUP_NAMES[kind],
        items.map((item) => {
          const text = escapeHtml(item.text);
          return item.link
            ? `<a class="pr-ink" href="${escapeHtml(absolute(links, item.link))}" target="_blank" style="color:${C.ink};text-decoration:underline;">${text}</a>`
            : text;
        }),
        kind === "feature",
      ),
    ),
    ...paragraphsOf(note.outro).map((p) =>
      emailParagraph(escapeHtml(p), "margin-top:20px;"),
    ),
  ].join("\n");

const patchNoteText = (note: PatchNote, links: EmailLinks): string[] => [
  ...paragraphsOf(note.intro).flatMap((p) => [p, ""]),
  ...groupedItems(highlightsOf(note.items))
    .flatMap((group) => group.items)
    .map(
      (item) =>
        `- ${PATCH_NOTE_GROUP_NAMES[item.kind]}: ${item.text}${item.link ? ` (${absolute(links, item.link)})` : ""}`,
    ),
  ...(note.items.length > 0 ? [""] : []),
  ...paragraphsOf(note.outro).flatMap((p) => [p, ""]),
];

export const patchNotesEmail = (
  data: {
    /** What the bell says: "New patch notes: v1.1". */
    subject: string;
    title: string | null;
    doc: RichTextDoc;
    /** The release as written, where it was: its links survive. */
    note?: PatchNote | null;
    link: string;
  },
  links: EmailLinks,
): RenderedEmail => {
  const href = absolute(links, data.link);
  const note = data.note ?? null;
  const title = note?.title ?? data.title ?? "New patch notes";
  const total = note?.items.length ?? 0;
  const label =
    total > highlightsOf(note?.items ?? []).length
      ? `See all ${total} changes`
      : "Read on PlayRates";
  const options = { skipFirstHeading: data.title !== null };
  return build({
    scope: "news",
    links,
    subject: data.subject,
    preview: "What’s new and what’s fixed on PlayRates.",
    title,
    body: [
      note
        ? patchNoteHtml(note, links)
        : richTextToEmailHtml(data.doc, options),
      `<div style="padding:12px 0 0;">${emailButton(escapeHtml(href), label)}</div>`,
    ].join("\n"),
    lines: [
      ...(note
        ? patchNoteText(note, links)
        : [...richTextToEmailText(data.doc, options), ""]),
      `${label}: ${href}`,
    ],
  });
};

/* ---------------------------------------------------------------- alert */

export type AlertContent =
  | { kind: "job"; job: string; failures: { part: string; message: string }[] }
  | { kind: "spike"; errors: "server" | "client"; count: number };

const ALERT_REASON = "You’re getting this because you’re a PlayRates admin.";

/** To the admins only, so no way out: it stops when they stop being one. */
export const alertEmail = (
  content: AlertContent,
  site: string,
): RenderedEmail => {
  const health = `${site}/admin/health`;
  const title =
    content.kind === "job"
      ? `${content.job} failed`
      : `${content.count} ${content.errors === "server" ? "failed requests" : "browser errors"} in the last hour`;
  const lines =
    content.kind === "job"
      ? [
          "These parts of it stopped with an error:",
          ...content.failures.map((f) => `${f.part}: ${f.message}`),
          "Everything else in it ran as normal, and it runs again tomorrow.",
        ]
      : [
          "More than usual. The newest are on the Health page, with their stacks.",
          "You won’t hear about this again for six hours.",
        ];
  const html = [
    ...lines.map((line, i) =>
      content.kind === "job" && i > 0 && i <= content.failures.length
        ? emailQuote(
            `${emailStrong(escapeHtml(content.failures[i - 1]!.part))}: ${escapeHtml(content.failures[i - 1]!.message)}`,
          )
        : emailParagraph(escapeHtml(line)),
    ),
    emailButton(escapeHtml(health), "Open Health"),
  ].join("\n");
  const footer = [{ href: health, label: "Health" }];
  return {
    subject: `PlayRates alert: ${title.charAt(0).toLowerCase()}${title.slice(1)}`,
    html: emailLayout({
      preview: escapeHtml(lines[0]!),
      title: escapeHtml(title),
      hero: "ink",
      body: html,
      reason: ALERT_REASON,
      site,
      links: footer,
    }),
    text: emailText({
      title,
      lines: [...lines, "", `Open Health: ${health}`],
      reason: ALERT_REASON,
      links: footer,
    }),
  };
};
