import type { CardThemeKey } from "@playrates/shared";
import {
  coverData,
  el,
  encode,
  heading,
  loadFonts,
  toPng,
  type Fetch,
  type Node,
} from "./draw.js";
import {
  ACCENTS,
  MUTED,
  SHADOW,
  SOFT,
  TEXT,
  avatar,
  canvas,
  coverNode,
  eyebrow,
  ground,
  levelTag,
  score,
  signature,
  stat,
  title,
  type Placed,
} from "./art.js";

export const WIDE = { width: 1200, height: 630 };
/** The margin every wide card keeps on all four sides. */
const M = 72;

/** A game as a card draws it: its portrait cover and its wide art. */
export interface CardGame {
  title: string;
  cover: string | null;
  art: string | null;
}

export interface GameCard {
  game: CardGame;
  year: string | null;
  developer: string | null;
  /** Players' average, out of 10; null before anyone has rated it. */
  average: number | null;
}

export interface ReviewCard {
  game: CardGame;
  author: string;
  rating: number | null;
  /** Some of what they wrote; null for a spoiler or a rating alone. */
  quote: string | null;
}

export interface ProfileCard {
  username: string;
  avatarUrl: string | null;
  level: number;
  playing: string | null;
  /** The art behind them: what they're playing, or what they logged last. */
  art: string | null;
  stats: { logged: number; finished: number; reviews: number; hours: number };
  theme: CardThemeKey;
}

export interface ListCard {
  name: string;
  owner: string;
  count: number;
  games: CardGame[];
}

export interface HubCard {
  heading: string;
  lead: string;
  /** None, and the logo's pattern stands where they would. */
  covers: (string | null)[];
}

/** One event: its name on one line, with one of its games coming in from
 *  the right. */
export interface EventCard {
  name: string;
  date: string;
  lead: string;
  /** That game's wide art; none, and the logo's pattern stands there. */
  art: string | null;
}

/** 9.5 as "9.5", never "9.50": a single rating, as the site says it. */
export const formatRating = (rating: number) =>
  String(Number(rating.toFixed(2)));
/** An average across people always carries two decimals: "8.00". */
export const formatAverage = (rating: number) => rating.toFixed(2);
export const formatCount = (n: number) =>
  n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("en-GB");

const QUOTE_MAX = 150;
/** Some of a review, cut at a word and closed with an ellipsis. */
export const quoteOf = (body: string): string | null => {
  const text = body.replace(/\s+/g, " ").trim();
  if (!text) return null;
  if (text.length <= QUOTE_MAX) return `“${text}”`;
  const cut = text.slice(0, QUOTE_MAX);
  const end = cut.lastIndexOf(" ");
  return `“${(end > 80 ? cut.slice(0, end) : cut).replace(/[\s,.;:!?–-]+$/, "")}…”`;
};

/**
 * The card most pages share: the cover from margin to margin on the left,
 * the words beside it, the signature level with the cover's foot.
 */
const coverCard = async (game: CardGame, words: Node[], fetchImpl: Fetch) => {
  const ch = WIDE.height - M * 2;
  const cw = Math.round(ch * 0.75);
  const [back, cover] = await Promise.all([
    ground(
      WIDE,
      {
        art: game.art ?? game.cover,
        dim: 0.42,
        shade: {
          to: "right",
          stops: [
            [0, 0.94],
            [0.45, 0.8],
            [1, 0.25],
          ],
        },
      },
      fetchImpl,
    ),
    coverData(game.cover, fetchImpl, "cover_big_2x"),
  ]);
  return canvas(WIDE, back, [
    coverNode(
      cover,
      game.title,
      {
        position: "absolute",
        left: M,
        top: M,
        width: cw,
        height: ch,
        boxShadow: SHADOW,
      },
      12,
    ),
    el(
      "div",
      {
        position: "absolute",
        left: M + cw + 56,
        top: M,
        right: M,
        bottom: M,
        flexDirection: "column",
        justifyContent: "space-between",
      },
      [el("div", { flexDirection: "column", gap: 14 }, words), signature()],
    ),
  ]);
};

/** Each is a link's preview, so a JPEG. */
const draw = async (tree: Node | Promise<Node>, size = WIDE) =>
  encode(await toPng(await tree, size, await loadFonts()), "jpg");

export const renderGameCard = (card: GameCard, fetchImpl: Fetch = fetch) =>
  draw(
    coverCard(
      card.game,
      [
        ...(card.year || card.developer
          ? [eyebrow([card.year, card.developer].filter(Boolean).join(" · "))]
          : []),
        title(card.game.title),
        ...(card.average !== null
          ? [
              el("div", { flexDirection: "column", gap: 10, marginTop: 18 }, [
                score(formatAverage(card.average), ACCENTS.default.accent, 64),
                el(
                  "div",
                  { fontSize: 24, fontWeight: 500, color: MUTED },
                  "Players’ average",
                ),
              ]),
            ]
          : []),
      ],
      fetchImpl,
    ),
  );

export const renderReviewCard = (card: ReviewCard, fetchImpl: Fetch = fetch) =>
  draw(
    coverCard(
      card.game,
      [
        eyebrow(`${card.author}’s review`),
        title(card.game.title),
        ...(card.rating !== null
          ? [
              el("div", { marginTop: 6 }, [
                score(formatRating(card.rating), ACCENTS.default.accent, 56),
              ]),
            ]
          : []),
        ...(card.quote
          ? [
              el(
                "div",
                {
                  marginTop: 10,
                  fontSize: 27,
                  fontWeight: 500,
                  color: SOFT,
                  lineHeight: 1.4,
                  lineClamp: 3,
                },
                card.quote,
              ),
            ]
          : []),
      ],
      fetchImpl,
    ),
  );

export const renderProfileCard = async (
  card: ProfileCard,
  fetchImpl: Fetch = fetch,
) => {
  const { accent, tint } = ACCENTS[card.theme];
  const [back, picture] = await Promise.all([
    ground(
      WIDE,
      {
        art: card.art,
        dim: 0.3,
        tint,
        shade: {
          to: "right",
          stops: [
            [0, 0.9],
            [0.55, 0.7],
            [1, 0.2],
          ],
        },
      },
      fetchImpl,
    ),
    coverData(card.avatarUrl, fetchImpl, "cover_big_2x"),
  ]);
  return draw(
    canvas(WIDE, back, [
      el("div", { position: "absolute", right: M, bottom: M }, [signature()]),
      el(
        "div",
        {
          position: "absolute",
          left: M,
          top: M,
          right: M,
          bottom: M,
          flexDirection: "column",
          justifyContent: "center",
          gap: 64,
        },
        [
          el("div", { alignItems: "center", gap: 36 }, [
            avatar(picture, card.username, 190, { colour: accent, width: 5 }),
            el("div", { flexDirection: "column", gap: 10, flexShrink: 1 }, [
              el(
                "div",
                {
                  ...heading(card.username.length > 16 ? 60 : 76),
                  color: TEXT,
                  lineHeight: 1,
                },
                card.username,
              ),
              el("div", { alignItems: "center", gap: 14 }, [
                levelTag(card.level, card.theme),
                ...(card.playing
                  ? [
                      el(
                        "div",
                        {
                          fontSize: 26,
                          fontWeight: 500,
                          color: SOFT,
                          lineClamp: 1,
                          maxWidth: 560,
                        },
                        `Playing ${card.playing}`,
                      ),
                    ]
                  : []),
              ]),
            ]),
          ]),
          el("div", { gap: 64, paddingLeft: 6 }, [
            stat(
              formatCount(card.stats.logged),
              card.stats.logged === 1 ? "game" : "games",
            ),
            stat(formatCount(card.stats.finished), "finished"),
            stat(
              formatCount(card.stats.reviews),
              card.stats.reviews === 1 ? "review" : "reviews",
            ),
            stat(
              formatCount(Math.round(card.stats.hours)),
              Math.round(card.stats.hours) === 1 ? "hour" : "hours",
            ),
          ]),
        ],
      ),
    ]),
  );
};

export const LIST_COVERS = 5;

export const renderListCard = async (
  card: ListCard,
  fetchImpl: Fetch = fetch,
) => {
  const gap = 16;
  const cw = (WIDE.width - M * 2 - gap * (LIST_COVERS - 1)) / LIST_COVERS;
  const ch = 250;
  const lead = card.games[0];
  const [back, covers] = await Promise.all([
    ground(
      WIDE,
      {
        art: lead?.art ?? lead?.cover,
        dim: 0.5,
        shade: {
          to: "down",
          stops: [
            [0, 0.92],
            [0.55, 0.7],
            [1, 0.9],
          ],
        },
      },
      fetchImpl,
    ),
    Promise.all(
      card.games
        .slice(0, LIST_COVERS)
        .map((g) => coverData(g.cover, fetchImpl)),
    ),
  ]);
  return draw(
    canvas(WIDE, back, [
      el(
        "div",
        {
          position: "absolute",
          left: M,
          top: M,
          right: M,
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 40,
        },
        [
          el("div", { flexDirection: "column", gap: 10, flexShrink: 1 }, [
            eyebrow(
              `A list by ${card.owner} · ${card.count.toLocaleString("en-GB")} ${card.count === 1 ? "game" : "games"}`,
            ),
            title(card.name, card.name.length > 28 ? 56 : 72),
          ]),
          el("div", { flexShrink: 0 }, [signature()]),
        ],
      ),
      ...card.games.slice(0, LIST_COVERS).map((g, i) =>
        coverNode(covers[i] ?? null, g.title, {
          position: "absolute",
          left: M + i * (cw + gap),
          bottom: M,
          width: cw,
          height: ch,
          boxShadow: "0 12px 28px rgba(0,0,0,0.5)",
        }),
      ),
    ]),
  );
};

const WALL_COVER = 176;
const WALL_GAP = 12;
/** Where a hub's three rows start, for as much room above as below. */
const HUB_WALL_TOP = (WIDE.height - 3 * WALL_COVER - 2 * WALL_GAP) / 2;

/** A wall of covers down the right, running off the edges, as the site's
 *  own card has it. */
export const coverWall = (urls: (string | null)[], top: number): Placed[] => {
  const cw = 132;
  const ch = WALL_COVER;
  const gap = WALL_GAP;
  const cols = 4;
  const x0 = WIDE.width - cols * (cw + gap) + gap + 40;
  return urls.map((url, i) => ({
    url,
    left: x0 + (i % cols) * (cw + gap),
    top: top + Math.floor(i / cols) * (ch + gap),
    width: cw,
    height: ch,
  }));
};

/** None over a wall of covers: a fade drawn on the plain ink beside them
 *  rounds to a slightly different ink in bands, which show as bars. */
const UNSHADED = {
  to: "right" as const,
  stops: [
    [0, 0],
    [1, 0],
  ] as [number, number][],
};

/** The logo's pattern, fading in from the words. */
const PATTERN_SHADE = {
  to: "right" as const,
  stops: [
    [0, 1],
    [0.4, 1],
    [0.62, 0.55],
    [1, 0.15],
  ] as [number, number][],
};

/** The logo's height, and as much room kept above, so the words sit in
 *  the middle. */
const SIGNATURE = 30;

export const renderHubCard = async (
  card: HubCard,
  fetchImpl: Fetch = fetch,
) => {
  const back = await ground(
    WIDE,
    card.covers.length > 0
      ? {
          wall: coverWall(card.covers.slice(0, 12), HUB_WALL_TOP),
          shade: UNSHADED,
        }
      : { pattern: true, shade: PATTERN_SHADE },
    fetchImpl,
  );
  return draw(
    canvas(WIDE, back, [
      el(
        "div",
        {
          position: "absolute",
          left: M,
          top: M,
          bottom: M,
          width: 580,
          flexDirection: "column",
          justifyContent: "space-between",
        },
        [
          el("div", { height: SIGNATURE }),
          el("div", { flexDirection: "column", gap: 16 }, [
            title(card.heading, card.heading.length > 24 ? 60 : 76),
            el(
              "div",
              {
                fontSize: 28,
                fontWeight: 500,
                color: SOFT,
                lineHeight: 1.3,
                lineClamp: 3,
              },
              card.lead,
            ),
          ]),
          signature(SIGNATURE),
        ],
      ),
    ]),
  );
};

/** Where an event's game starts to come in. */
const EVENT_ART = 400;

/** The largest a name can be and stay on one line. Readex Pro's bold runs
 *  to about 0.6 of its size a letter at its widest. */
export const oneLineSize = (text: string) =>
  Math.max(
    40,
    Math.min(92, Math.floor((WIDE.width - M * 2) / (text.length * 0.6))),
  );

export const renderEventCard = async (
  card: EventCard,
  fetchImpl: Fetch = fetch,
) => {
  const back = await ground(
    WIDE,
    {
      ...(card.art
        ? { art: card.art, artFrom: EVENT_ART, dim: 0.1 }
        : { pattern: true }),
      shade: {
        to: "right",
        stops: [
          [0, 1],
          [EVENT_ART / WIDE.width, 1],
          [0.62, 0.5],
          [1, 0.05],
        ],
      },
    },
    fetchImpl,
  );
  return draw(
    canvas(WIDE, back, [
      el(
        "div",
        {
          position: "absolute",
          left: M,
          top: M,
          right: M,
          bottom: M,
          flexDirection: "column",
          justifyContent: "space-between",
        },
        [
          el("div", { height: SIGNATURE }),
          el("div", { flexDirection: "column", gap: 18 }, [
            eyebrow(card.date, 30),
            title(card.name, oneLineSize(card.name)),
            el(
              "div",
              {
                fontSize: 32,
                fontWeight: 500,
                color: SOFT,
                lineHeight: 1.3,
                lineClamp: 2,
                maxWidth: 820,
              },
              card.lead,
            ),
          ]),
          signature(SIGNATURE),
        ],
      ),
    ]),
  );
};
