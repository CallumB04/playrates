/**
 * The pieces every PlayRates email is built from: the auth emails Supabase
 * sends (written out by scripts/emails/build.mjs) and the ones the API
 * sends. Plain strings with inline styles and tables, as mail apps need.
 *
 * Images come from the live site unless the caller names somewhere else (a
 * local stack): a mail app fetches them long after sending, from wherever
 * the reader is. Links are whatever the caller passes.
 */
import {
  CONTACT_EMAIL,
  DISCORD_INVITE_URL,
  SITE_ORIGIN,
  TIKTOK_URL,
} from "../constants/site.js";
import { igdbSized } from "../igdbImage.js";

/* Light by default: it's what every mail app draws reliably, and Gmail on
   iOS turns a dark email light anyway, shifting the purple as it goes.
   Apple Mail and Outlook honour the dark block below and get the site's
   night, from the same tokens (frontend/src/styles/theme.css). */
export const EMAIL_COLOURS = {
  page: "#f1eff7",
  paper: "#fdfcff",
  panel: "#f5f3fa",
  ink: "#0f0e12",
  body: "#46414f",
  quiet: "#635d6f",
  rule: "#e4e1ec",
  iris: "#6a44f0",
  irisSoft: "#ebe6fd",
  goldSoft: "#fff1c9",
} as const;

export const EMAIL_DARK_COLOURS = {
  page: "#0f0e12",
  paper: "#17151a",
  panel: "#1d1b22",
  ink: "#f9f8fc",
  body: "#bdb7c7",
  quiet: "#948da3",
  rule: "#2a282f",
  iris: "#9a83ff",
  irisSoft: "#2a2342",
  goldSoft: "#2b2412",
} as const;

const C = EMAIL_COLOURS;
const D = EMAIL_DARK_COLOURS;

// Geist where the mail app loads web fonts (Apple Mail, new Outlook), the
// reader's own system face everywhere else.
export const EMAIL_SANS =
  "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const SANS = EMAIL_SANS;
/** An email's title, in the site's heading face where web fonts load. */
export const EMAIL_HEADING = `'Readex Pro', ${EMAIL_SANS}`;

/**
 * The banner every email opens with: the logo, and the brand's quarter-turn
 * pattern to its right. One drawing in three colours, made by
 * scripts/emails/build.mjs at twice this size. The ground is baked into the
 * picture, so a mail app that recolours a dark email can't lose the logo.
 * Their addresses are fixed: emails in inboxes load them for good.
 */
const BANNER = { width: 600, height: 112 } as const;
export const EMAIL_HEROES = {
  /** People, news, and anything else. */
  purple: { ...BANNER, ground: "#6a44f0" },
  /** Something earned or given. */
  gold: { ...BANNER, ground: "#ffc933" },
  /** An account's security, Wrapped, and the admins' alerts. */
  ink: { ...BANNER, ground: "#0f0e12" },
} as const;
export type EmailHero = keyof typeof EMAIL_HEROES;

/** For anything a member wrote: a username, a thread title, a list name. */
export const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const isAbsolute = (src: string | null | undefined): src is string =>
  !!src && /^https?:\/\//.test(src);

/** A paragraph. `html` is trusted: escape what goes into it. */
export const emailParagraph = (html: string, extra = "", className = "") =>
  `<p class="pr-body${className ? ` ${className}` : ""}" style="margin:0 0 18px;font-family:${SANS};font-size:16px;line-height:26px;color:${C.body};${extra}">${html}</p>`;

export const emailStrong = (html: string) =>
  `<span class="pr-ink" style="color:${C.ink};font-weight:600;">${html}</span>`;

export const emailLink = (href: string, html: string) =>
  `<a class="pr-link" href="${href}" target="_blank" style="color:${C.iris};text-decoration:underline;">${html}</a>`;

/** The one thing to do. Classic Outlook draws the VML twin, which keeps the
 *  rounded corners and the padding its Word engine would otherwise drop. */
export const emailButton = (href: string, label: string) => {
  const width = Math.max(220, Math.round(label.length * 10 + 72));
  return `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="pr-btn-wrap" style="margin:8px 0 0;">
  <tr>
    <td class="pr-btn-cell" align="center" bgcolor="${C.iris}" style="border-radius:12px;background-color:${C.iris};">
      <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${href}" style="height:56px;v-text-anchor:middle;width:${width}px;" arcsize="21%" stroke="f" fillcolor="${C.iris}"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:17px;font-weight:700;">${label}</center></v:roundrect><![endif]-->
      <!--[if !mso]><!--><a class="pr-btn" href="${href}" target="_blank" style="display:inline-block;padding:16px 34px;font-family:${EMAIL_HEADING};font-size:17px;font-weight:700;line-height:24px;color:#ffffff;text-decoration:none;border-radius:12px;">${label}</a><!--<![endif]-->
    </td>
  </tr>
</table>`;
};

/** The link written out, for a mail app that won't open the button. */
export const emailPlainLink = (href: string) =>
  `<p class="pr-muted" style="margin:24px 0 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.quiet};">If the button doesn’t work, paste this into your browser:<br><a href="${href}" target="_blank" class="pr-muted" style="color:${C.quiet};text-decoration:underline;word-break:break-all;">${href}</a></p>`;

/** A quieter line under the main one: when a link runs out, what to do if
 *  it wasn't you. */
export const emailNote = (html: string) =>
  `<p class="pr-muted" style="margin:22px 0 0;font-family:${SANS};font-size:14px;line-height:22px;color:${C.quiet};">${html}</p>`;

/** What someone wrote, set apart on a tinted panel. */
export const emailQuote = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td class="pr-panel" bgcolor="${C.panel}" style="background-color:${C.panel};border-radius:12px;padding:18px 22px;"><p class="pr-ink" style="margin:0;font-family:${SANS};font-size:16px;line-height:26px;color:${C.ink};">${html}</p></td></tr></table>`;

/**
 * A member's picture, or the first letter of their name on a soft disc where
 * there's none (or the mail app blocks it). `size` is what's shown; the
 * picture is drawn twice that for sharp screens.
 */
export const emailAvatar = (src: string | null, name: string, size = 56) => {
  const initial = escapeHtml((name.trim()[0] ?? "?").toUpperCase());
  const round = `border-radius:${size / 2}px;`;
  return isAbsolute(src)
    ? `<img src="${escapeHtml(src)}" width="${size}" height="${size}" alt="${escapeHtml(name)}" style="display:block;width:${size}px;height:${size}px;border:0;${round}object-fit:cover;background-color:${C.irisSoft};font-family:${SANS};font-size:12px;color:${C.quiet};">`
    : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="pr-avatar" width="${size}" height="${size}" align="center" valign="middle" bgcolor="${C.irisSoft}" style="width:${size}px;height:${size}px;${round}background-color:${C.irisSoft};font-family:${SANS};font-size:${Math.round(size * 0.4)}px;font-weight:600;line-height:${size}px;color:${C.iris};">${initial}</td></tr></table>`;
};

const panel = (inner: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td class="pr-panel" bgcolor="${C.panel}" style="background-color:${C.panel};border-radius:16px;padding:20px 22px;">${inner}</td></tr></table>`;

const beside = (avatar: string, words: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="64" valign="middle" style="padding:0 18px 0 0;">${avatar}</td><td valign="middle">${words}</td></tr></table>`;

/** What happened, beside the picture of who did it. The title has already
 *  named them. `html` is trusted. */
export const emailPerson = (
  name: string,
  avatar: string | null,
  html: string,
) =>
  panel(
    beside(
      emailAvatar(avatar, name, 64),
      `<p class="pr-ink" style="margin:0;font-family:${SANS};font-size:17px;line-height:26px;color:${C.ink};">${html}</p>`,
    ),
  );

/** What someone wrote, drawn as a message is on the site: their picture and
 *  name, where it was, then their words. */
export const emailMessage = ({
  name,
  avatar,
  where,
  quote,
}: {
  /** Plain text, escaped here, as `where` and `quote` are. */
  name: string;
  avatar: string | null;
  where: string;
  quote: string;
}) =>
  panel(
    `${beside(
      emailAvatar(avatar, name, 64),
      `<p class="pr-ink" style="margin:0;font-family:${EMAIL_HEADING};font-size:19px;line-height:26px;font-weight:700;color:${C.ink};">${escapeHtml(name)}</p><p class="pr-muted" style="margin:2px 0 0;font-family:${SANS};font-size:14px;line-height:21px;color:${C.quiet};">${escapeHtml(where)}</p>`,
    )}${quote ? `<p class="pr-ink" style="margin:16px 0 0;font-family:${SANS};font-size:17px;line-height:27px;color:${C.ink};">${escapeHtml(quote)}</p>` : ""}`,
  );

export interface EmailGame {
  href: string;
  /** Plain text: escaped here. */
  title: string;
  cover: string | null;
}

/** IGDB's own shape, 264 by 374: a mail app that ignores object-fit
 *  stretches any other. */
const coverHeight = (width: number) => Math.round((width * 374) / 264);

const cover = (game: EmailGame, width: number) =>
  isAbsolute(game.cover)
    ? `<a href="${game.href}" target="_blank" style="text-decoration:none;"><img src="${escapeHtml(igdbSized(game.cover, "cover_big_2x"))}" width="${width}" height="${coverHeight(width)}" alt="${escapeHtml(game.title)}" style="display:block;width:100%;max-width:${width}px;height:auto;border:0;border-radius:12px;background-color:${C.irisSoft};font-family:${SANS};font-size:13px;color:${C.quiet};"></a>`
    : "";

/**
 * One game: its cover, with what there is to say and do beside it. `html` is
 * trusted. Without a cover a mail app can fetch, the words stand alone.
 */
export const emailGame = (
  game: EmailGame,
  html: string,
  { gold = false }: { gold?: boolean } = {},
) => {
  const art = cover(game, 168);
  if (!art) return html;
  const [name, ground] = gold ? ["pr-gold", C.goldSoft] : ["pr-panel", C.panel];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="${name} pr-game" bgcolor="${ground}" style="background-color:${ground};border-radius:16px;padding:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="pr-cover" width="168" valign="middle" style="width:168px;">${art}</td><td class="pr-beside" valign="middle" style="padding:0 0 0 28px;">${html}</td></tr></table></td></tr></table>`;
};

/** The most games one email draws. The button goes to the rest. */
const GAMES_SHOWN = 9;

/** Several games: their covers in rows, each with its name under it. */
export const emailGames = (games: EmailGame[]) => {
  const shown = games.slice(0, GAMES_SHOWN);
  // Two and four sit better in pairs than with a gap beside them.
  const across = shown.length === 2 || shown.length === 4 ? 2 : 3;
  const width = across === 2 ? 210 : 156;
  const rows = Array.from(
    { length: Math.ceil(shown.length / across) },
    (_, i) => shown.slice(i * across, (i + 1) * across),
  );
  // Shared out so the outer covers meet the edges and all are one width.
  const side = (part: number) => Math.round((18 * part) / across);
  const cell = (game: EmailGame | undefined, i: number) =>
    `<td width="${Math.floor(100 / across)}%" valign="top" style="padding:0 ${side(across - 1 - i)}px 24px ${side(i)}px;">${
      game
        ? `${cover(game, width)}<p style="margin:12px 0 0;font-family:${SANS};font-size:15px;line-height:21px;font-weight:600;"><a class="pr-ink" href="${game.href}" target="_blank" style="color:${C.ink};text-decoration:none;">${escapeHtml(game.title)}</a></p>`
        : "&nbsp;"
    }</td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 4px;table-layout:fixed;">${rows
    .map(
      (row) =>
        `<tr>${Array.from({ length: across }, (_, i) => cell(row[i], i)).join("")}</tr>`,
    )
    .join("")}</table>`;
};

/** A few things under a heading of their own, a line each. `lead`
 *  is the group to read first. Everything in it is trusted. */
export const emailGroup = (heading: string, lines: string[], lead = false) => {
  const [name, ground] = lead ? ["pr-lead", C.irisSoft] : ["pr-panel", C.panel];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;"><tr><td class="${name}" bgcolor="${ground}" style="background-color:${ground};border-radius:16px;padding:20px 24px 22px;"><p class="pr-link" style="margin:0;font-family:${EMAIL_HEADING};font-size:18px;line-height:24px;font-weight:700;color:${C.iris};">${heading}</p>${lines
    .map(
      (line) =>
        `<p class="pr-ink" style="margin:8px 0 0;font-family:${SANS};font-size:${lead ? 18 : 16}px;line-height:26px;${lead ? "font-weight:500;" : ""}color:${C.ink};">${line}</p>`,
    )
    .join("")}</td></tr></table>`;
};

/** One big number and what it counts. */
export const emailFigure = (value: string, label: string) =>
  `<p class="pr-ink pr-stat" style="margin:0;font-family:${EMAIL_HEADING};font-size:42px;line-height:48px;font-weight:700;letter-spacing:-0.03em;color:${C.ink};">${value}</p><p class="pr-body" style="margin:2px 0 20px;font-family:${SANS};font-size:15px;line-height:21px;color:${C.body};">${label}</p>`;

/** One to three figures side by side: what someone earned, how far along.
 *  On gold, the brand's colour for a thing earned. */
export const emailStats = (stats: { value: string; label: string }[]) => {
  const width = Math.floor(100 / stats.length);
  const cells = stats
    .map(
      (s) =>
        `<td width="${width}%" valign="top" style="padding:0 8px 0 0;"><p class="pr-ink pr-stat" style="margin:0;font-family:${EMAIL_HEADING};font-size:42px;line-height:48px;font-weight:700;letter-spacing:-0.03em;color:${C.ink};">${s.value}</p><p class="pr-body" style="margin:2px 0 0;font-family:${SANS};font-size:15px;line-height:21px;color:${C.body};">${s.label}</p></td>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td class="pr-gold" bgcolor="${C.goldSoft}" style="background-color:${C.goldSoft};border-radius:16px;padding:20px 24px 18px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table></td></tr></table>`;
};

const footLink = (href: string, label: string) =>
  `<a class="pr-muted" href="${href}" target="_blank" style="color:${C.quiet};text-decoration:underline;">${label}</a>`;

export interface EmailLayout {
  /** The line a mail app shows beside the subject. */
  preview: string;
  title: string;
  /** Built from the pieces above. */
  body: string;
  /** Why this email came. */
  reason: string;
  /** Where the site lives for links in the footer; the live site unless
   *  sending from a local stack. */
  site?: string;
  /** Where the email's own pictures and fonts are fetched from. */
  assets?: string;
  /** The footer's ways out: "Turn these off", "Email settings". */
  links?: { href: string; label: string }[];
  /** The banner's colour. */
  hero?: EmailHero;
}

// The preview text's padding: without it a mail app fills the rest of the
// inbox line with whatever comes next, the header's alt text and so on.
const PREVIEW_PAD = "&#847;&zwnj;&nbsp;".repeat(80);

/* Its own block: Gmail drops a whole <style> it doesn't like, and the
   Outlook rules' attribute selectors are what it doesn't like. */
const outlookDark = `[data-ogsc] .pr-ink { color: ${D.ink} !important; }
  [data-ogsc] .pr-body { color: ${D.body} !important; }
  [data-ogsc] .pr-muted { color: ${D.quiet} !important; }
  [data-ogsc] .pr-link { color: ${D.iris} !important; }
  [data-ogsb] .pr-page { background-color: ${D.page} !important; }
  [data-ogsb] .pr-card { background-color: ${D.paper} !important; }
  [data-ogsb] .pr-panel { background-color: ${D.panel} !important; }
  [data-ogsb] .pr-lead { background-color: ${D.irisSoft} !important; }
  [data-ogsb] .pr-gold { background-color: ${D.goldSoft} !important; }`;

const heroImage = (assets: string, site: string, hero: EmailHero) => {
  const { width, height, ground } = EMAIL_HEROES[hero];
  const ink = hero === "gold" ? C.ink : "#ffffff";
  return `<a href="${site}" target="_blank" style="text-decoration:none;"><img src="${assets}/email/hero-${hero}.png" width="${width}" height="${height}" alt="PlayRates" style="display:block;width:100%;max-width:${width}px;height:auto;border:0;border-radius:20px 20px 0 0;background-color:${ground};font-family:${EMAIL_HEADING};font-size:24px;font-weight:700;color:${ink};"></a>`;
};

/**
 * Every email is one card: the same banner, the title, what happened and the one thing to do. Under it, why this came,
 * how to stop it and how to reach us.
 */
export const emailLayout = ({
  preview,
  title,
  body,
  reason,
  site = SITE_ORIGIN,
  assets = SITE_ORIGIN,
  links = [],
  hero = "purple",
}: EmailLayout) => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${title}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>td, p, a, h1, h2, span { font-family: Arial, sans-serif !important; }</style><![endif]-->
<style>
  @font-face { font-family: 'Geist'; font-style: normal; font-weight: 100 900; font-display: swap; src: url(${assets}/email/fonts/geist.woff2) format('woff2'); }
  @font-face { font-family: 'Geist Mono'; font-style: normal; font-weight: 100 900; font-display: swap; src: url(${assets}/email/fonts/geist-mono.woff2) format('woff2'); }
  @font-face { font-family: 'Readex Pro'; font-style: normal; font-weight: 700; font-display: swap; src: url(${assets}/email/fonts/readex-pro.woff2) format('woff2'); }
</style>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  body { margin: 0; padding: 0; width: 100%; -webkit-text-size-adjust: 100%; }
  a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
  @media (max-width: 620px) {
    .pr-outer { padding: 10px 10px 36px !important; }
    .pr-pad { padding: 30px 24px 32px !important; }
    .pr-title { font-size: 29px !important; line-height: 35px !important; }
    .pr-game { padding: 14px !important; }
    .pr-cover { width: 112px !important; }
    .pr-beside { padding-left: 16px !important; }
    .pr-beside .pr-btn { padding: 14px 8px !important; font-size: 15px !important; }
    .pr-foot { padding: 24px 14px 0 !important; }
    .pr-stat { font-size: 34px !important; line-height: 40px !important; }
    .pr-btn-wrap, .pr-btn-cell { width: 100% !important; }
    .pr-btn { display: block !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .pr-page { background-color: ${D.page} !important; }
    .pr-card { background-color: ${D.paper} !important; border-color: ${D.rule} !important; }
    .pr-panel { background-color: ${D.panel} !important; }
    .pr-gold { background-color: ${D.goldSoft} !important; }
    .pr-lead { background-color: ${D.irisSoft} !important; }
    .pr-avatar { background-color: ${D.irisSoft} !important; color: ${D.iris} !important; }
    .pr-ink { color: ${D.ink} !important; }
    .pr-body { color: ${D.body} !important; }
    .pr-muted { color: ${D.quiet} !important; }
    .pr-link { color: ${D.iris} !important; }
    .pr-rule { border-color: ${D.rule} !important; }
  }
</style>
<style>
  ${outlookDark}
</style>
</head>
<body class="pr-page" style="margin:0;padding:0;background-color:${C.page};">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${preview}${PREVIEW_PAD}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="pr-page" bgcolor="${C.page}" style="background-color:${C.page};">
  <tr>
    <td class="pr-outer" align="center" style="padding:32px 16px 48px;">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" lang="en" style="max-width:600px;">
        <tr>
          <td>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="pr-card" bgcolor="${C.paper}" style="background-color:${C.paper};border:1px solid ${C.rule};border-radius:21px;border-collapse:separate;">
              <tr><td bgcolor="${EMAIL_HEROES[hero].ground}" style="background-color:${EMAIL_HEROES[hero].ground};border-radius:20px 20px 0 0;">${heroImage(assets, site, hero)}</td></tr>
              <tr>
                <td class="pr-pad" style="padding:40px 48px 46px;">
                  <h1 class="pr-ink pr-title" style="margin:0 0 20px;font-family:${EMAIL_HEADING};font-size:36px;line-height:42px;font-weight:700;letter-spacing:-0.03em;color:${C.ink};">${title}</h1>
                  ${body}
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td class="pr-foot" style="padding:30px 6px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.quiet};">
            <p class="pr-muted" style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.quiet};">${reason}</p>${
              links.length > 0
                ? `\n            <p class="pr-muted" style="margin:6px 0 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.quiet};">${links.map((l) => footLink(l.href, l.label)).join(" &nbsp;·&nbsp; ")}</p>`
                : ""
            }
            <p class="pr-muted" style="margin:22px 0 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.quiet};">Something wrong? Email ${footLink(`mailto:${CONTACT_EMAIL}`, CONTACT_EMAIL)}, or post in the ${footLink(DISCORD_INVITE_URL, "Discord")}.</p>
            <p class="pr-muted" style="margin:6px 0 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.quiet};"><a class="pr-muted" href="${site}" target="_blank" style="color:${C.quiet};text-decoration:none;font-weight:600;">PlayRates</a> · a single home for all your games · ${footLink(TIKTOK_URL, "TikTok")}</p>
          </td>
        </tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>
`;

/** The plain-text version alongside: what it says, and the same ways out. */
export const emailText = ({
  title,
  lines,
  reason,
  links = [],
}: {
  title: string;
  lines: string[];
  reason: string;
  links?: { href: string; label: string }[];
}) =>
  [
    title,
    "",
    ...lines,
    "",
    "---",
    reason,
    ...links.map((l) => `${l.label}: ${l.href}`),
    `Questions? ${CONTACT_EMAIL}`,
  ].join("\n");
