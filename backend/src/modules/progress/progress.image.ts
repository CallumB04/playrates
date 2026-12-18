import { type CardThemeKey, type Metal } from "@playrates/shared";
import {
  coverData,
  el,
  host,
  loadFonts,
  toPng,
  type Node,
} from "../share/draw.js";
import {
  ACCENTS,
  MUTED,
  SOFT,
  TEXT,
  avatar,
  canvas,
  ground,
  levelTag,
  signature,
  stat,
} from "../share/art.js";

/** Everything the card shows, from the profile, its counts and badges. */
export interface PlayerCardSource {
  username: string;
  avatarUrl: string | null;
  level: number;
  /** 0 to 1 through the level. */
  progress: number;
  xp: number;
  stats: { logged: number; finished: number; reviews: number; hours: number };
  showcase: { name: string; metal: Metal }[];
  /** The cover of what they logged last, behind them. */
  art: string | null;
  /** What the owner wears, and the themes they may wear. */
  theme: CardThemeKey;
  unlocked: CardThemeKey[];
}

// Each metal as a light-to-dark sweep, as the medals on the site.
export const METAL: Record<Metal, [string, string]> = {
  1: ["#f0b483", "#8a4a22"],
  2: ["#eef2f7", "#7c8796"],
  3: ["#ffe08a", "#a87400"],
  4: ["#d9f6ff", "#8b7cff"],
};

export const ring = (
  progress: number,
  size: number,
  stroke: number,
  colour: string,
) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return el(
    "svg",
    { width: size, height: size, position: "absolute" },
    [
      el("circle", {}, [], {
        cx: size / 2,
        cy: size / 2,
        r,
        fill: "none",
        stroke: "rgba(255,255,255,0.12)",
        strokeWidth: stroke,
      }),
      el("circle", {}, [], {
        cx: size / 2,
        cy: size / 2,
        r,
        fill: "none",
        stroke: colour,
        strokeWidth: stroke,
        strokeLinecap: "round",
        strokeDasharray: `${c * Math.max(0.02, progress)} ${c}`,
        transform: `rotate(-90 ${size / 2} ${size / 2})`,
      }),
    ],
    { width: size, height: size, viewBox: `0 0 ${size} ${size}` },
  );
};

const badge = (name: string, metal: Metal) =>
  el("div", { flexDirection: "column", alignItems: "center", width: 150 }, [
    el(
      "div",
      {
        width: 84,
        height: 84,
        borderRadius: 42,
        alignItems: "center",
        justifyContent: "center",
        backgroundImage: `linear-gradient(145deg, ${METAL[metal][0]}, ${METAL[metal][1]})`,
        boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
      },
      [
        el(
          "div",
          {
            width: 64,
            height: 64,
            borderRadius: 32,
            border: "3px solid rgba(255,255,255,0.55)",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 30,
            fontWeight: 800,
            color: "rgba(20,14,30,0.75)",
          },
          name.slice(0, 1),
        ),
      ],
    ),
    el(
      "div",
      {
        marginTop: 12,
        fontSize: 20,
        fontWeight: 700,
        color: SOFT,
        textAlign: "center",
        justifyContent: "center",
        lineClamp: 2,
      },
      name,
    ),
  ]);

export const formatCount = (n: number) =>
  n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("en-GB");

const WIDTH = 1080;
const HEIGHT = 1350;

/** Someone's level, figures and best badges as a picture to post, over
 *  the cover of what they logged last. */
export const renderPlayerCard = async (
  card: PlayerCardSource,
  requested?: CardThemeKey,
): Promise<Buffer> => {
  // A theme the owner hasn't unlocked is quietly their own instead.
  const themeKey =
    requested && card.unlocked.includes(requested) ? requested : card.theme;
  const { accent, tint } = ACCENTS[themeKey];
  const size = { width: WIDTH, height: HEIGHT };
  const [picture, back, fontData] = await Promise.all([
    coverData(card.avatarUrl, fetch, "cover_big_2x"),
    ground(
      size,
      {
        art: card.art,
        dim: 0.25,
        tint,
        shade: {
          to: "down",
          stops: [
            [0, 0.2],
            [0.45, 0.75],
            [1, 0.96],
          ],
        },
      },
      fetch,
    ),
    loadFonts(),
  ]);

  const tree: Node = canvas(size, back, [
    el(
      "div",
      {
        position: "absolute",
        left: 80,
        top: 90,
        right: 80,
        bottom: 80,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
      },
      [
        el(
          "div",
          {
            flexDirection: "column",
            alignItems: "center",
            gap: 28,
            marginTop: 20,
          },
          [
            avatar(picture, card.username, 300, { colour: accent, width: 8 }),
            el(
              "div",
              {
                fontSize: card.username.length > 14 ? 80 : 104,
                fontWeight: 800,
                color: TEXT,
                letterSpacing: -4,
                lineHeight: 1,
              },
              card.username,
            ),
            el("div", { alignItems: "center", gap: 18 }, [
              levelTag(card.level, accent, 32),
              el(
                "div",
                { fontSize: 32, fontWeight: 500, color: SOFT },
                `${formatCount(card.xp)} XP`,
              ),
            ]),
          ],
        ),
        el("div", { width: "100%", flexDirection: "column", gap: 40 }, [
          el(
            "div",
            {
              width: "100%",
              justifyContent: "space-between",
              padding: "40px 48px",
              backgroundColor: "rgba(15,14,18,0.62)",
              borderRadius: 22,
              border: "1px solid rgba(255,255,255,0.08)",
            },
            [
              stat(
                formatCount(card.stats.logged),
                card.stats.logged === 1 ? "game" : "games",
                64,
              ),
              stat(formatCount(card.stats.finished), "finished", 64),
              stat(
                formatCount(card.stats.reviews),
                card.stats.reviews === 1 ? "review" : "reviews",
                64,
              ),
              stat(
                formatCount(Math.round(card.stats.hours)),
                Math.round(card.stats.hours) === 1 ? "hour" : "hours",
                64,
              ),
            ],
          ),
          ...(card.showcase.length > 0
            ? [
                el(
                  "div",
                  { justifyContent: "center", gap: 12 },
                  card.showcase.slice(0, 5).map((b) => badge(b.name, b.metal)),
                ),
              ]
            : []),
        ]),
        el(
          "div",
          {
            width: "100%",
            justifyContent: "space-between",
            alignItems: "center",
          },
          [
            signature(48),
            el(
              "div",
              { fontSize: 28, fontWeight: 500, color: MUTED },
              `${host}/user/${card.username}`,
            ),
          ],
        ),
      ],
    ),
  ]);

  return toPng(tree, size, fontData);
};
