import type { CardThemeKey, Metal } from "@playrates/shared";
import type { IconNode } from "lucide";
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
  SHADOW,
  SOFT,
  TEXT,
  avatar,
  canvas,
  ground,
  levelTag,
  score,
  signature,
} from "../share/art.js";
import { METAL, ring } from "./progress.image.js";

/** What a moment's picture puts in the middle. */
export type MomentHero =
  | { kind: "badge"; icon: IconNode | null; metal: Metal }
  | { kind: "level"; level: number }
  | { kind: "game"; cover: string | null; rating: number | null }
  | { kind: "shelf"; covers: string[] };

/** One moment worth sharing, as its picture says it. */
export interface MomentSource {
  hero: MomentHero;
  eyebrow: string;
  headline: string;
  detail: string;
  invite: string;
  username: string;
  avatarUrl: string | null;
  level: number;
  theme: CardThemeKey;
}

const WIDTH = 1080;
const HEIGHT = 1350;
const HERO = 600;

/** A long game title steps down rather than running off the picture. */
const headlineSize = (text: string) =>
  text.length > 44 ? 56 : text.length > 26 ? 68 : 88;

/** 9, not the table's 9.00: one person's rating. */
const ratingFigure = (rating: number) => String(Number(rating.toFixed(2)));

const medal = (icon: IconNode | null, metal: Metal) =>
  el(
    "div",
    {
      width: 440,
      height: 440,
      borderRadius: 220,
      alignItems: "center",
      justifyContent: "center",
      backgroundImage: `linear-gradient(150deg, ${METAL[metal][0]}, ${METAL[metal][1]})`,
      boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
    },
    [
      el(
        "div",
        {
          width: 360,
          height: 360,
          borderRadius: 180,
          border: "6px solid rgba(255,255,255,0.5)",
          alignItems: "center",
          justifyContent: "center",
        },
        icon
          ? [
              el(
                "svg",
                { width: 200, height: 200 },
                icon.map(([tag, attrs]) => el(tag, {}, [], attrs)),
                {
                  width: 200,
                  height: 200,
                  viewBox: "0 0 24 24",
                  fill: "none",
                  stroke: "rgba(20,14,30,0.78)",
                  strokeWidth: 2,
                  strokeLinecap: "round",
                  strokeLinejoin: "round",
                },
              ),
            ]
          : [],
      ),
    ],
  );

const levelRing = (level: number, accent: string) =>
  el(
    "div",
    {
      position: "relative",
      width: 460,
      height: 460,
      alignItems: "center",
      justifyContent: "center",
    },
    [
      ring(1, 460, 22, accent),
      el(
        "div",
        {
          width: 380,
          height: 380,
          borderRadius: 190,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(15,14,18,0.62)",
        },
        [
          el(
            "div",
            {
              fontSize: level >= 100 ? 170 : 220,
              fontWeight: 800,
              letterSpacing: -6,
              color: TEXT,
              lineHeight: 1,
            },
            String(level),
          ),
        ],
      ),
    ],
  );

const cover = (data: string | null, width: number, extra = {}) =>
  data
    ? el(
        "img",
        {
          width,
          height: Math.round(width * (4 / 3)),
          borderRadius: 18,
          objectFit: "cover",
          boxShadow: SHADOW,
          ...extra,
        },
        [],
        { src: data, width, height: Math.round(width * (4 / 3)) },
      )
    : el("div", {
        width,
        height: Math.round(width * (4 / 3)),
        borderRadius: 18,
        backgroundColor: "rgba(255,255,255,0.08)",
        border: "2px solid rgba(255,255,255,0.12)",
        ...extra,
      });

const gameHero = (data: string | null, rating: number | null, accent: string) =>
  el("div", { flexDirection: "column", alignItems: "center", gap: 24 }, [
    cover(data, rating === null ? 420 : 390),
    ...(rating === null ? [] : [score(ratingFigure(rating), accent, 56)]),
  ]);

/** The newest covers in a straight row, the newest first. */
const shelfHero = (covers: (string | null)[]) =>
  el(
    "div",
    { gap: 16, alignItems: "center" },
    covers.slice(0, 5).map((c) => cover(c, 180)),
  );

/** A moment worth sharing (a badge, a level, a finished game, a shelf
 *  milestone) as a picture of its own, with whose it is along the bottom. */
export const renderMoment = async (moment: MomentSource): Promise<Buffer> => {
  const { accent, tint } = ACCENTS[moment.theme];
  const { hero } = moment;
  const art =
    hero.kind === "game"
      ? hero.cover
      : hero.kind === "shelf"
        ? (hero.covers[0] ?? null)
        : null;
  const [picture, fontData, covers, back] = await Promise.all([
    coverData(moment.avatarUrl, fetch),
    loadFonts(),
    Promise.all(
      hero.kind === "game"
        ? [coverData(hero.cover, fetch, "cover_big_2x")]
        : hero.kind === "shelf"
          ? hero.covers.map((url) => coverData(url, fetch))
          : [],
    ),
    ground(
      { width: WIDTH, height: HEIGHT },
      {
        art,
        dim: 0.45,
        tint,
        shade: {
          to: "down",
          stops: [
            [0, 0.7],
            [0.5, 0.82],
            [1, 0.96],
          ],
        },
      },
      fetch,
    ),
  ]);

  const middle =
    hero.kind === "badge"
      ? medal(hero.icon, hero.metal)
      : hero.kind === "level"
        ? levelRing(hero.level, accent)
        : hero.kind === "game"
          ? gameHero(covers[0] ?? null, hero.rating, accent)
          : shelfHero(covers);

  const tree: Node = canvas({ width: WIDTH, height: HEIGHT }, back, [
    el(
      "div",
      {
        position: "absolute",
        top: 64,
        left: 64,
        right: 64,
        justifyContent: "space-between",
        alignItems: "center",
      },
      [
        el(
          "div",
          { fontSize: 26, fontWeight: 700, color: SOFT, letterSpacing: 3 },
          moment.eyebrow,
        ),
        signature(44),
      ],
    ),
    el(
      "div",
      {
        position: "absolute",
        left: 64,
        right: 64,
        top: 170,
        flexDirection: "column",
        alignItems: "center",
      },
      [
        el(
          "div",
          { height: HERO, alignItems: "center", justifyContent: "center" },
          [middle],
        ),
        el(
          "div",
          {
            marginTop: 36,
            maxWidth: 940,
            textAlign: "center",
            justifyContent: "center",
            fontSize: headlineSize(moment.headline),
            fontWeight: 800,
            letterSpacing: -2,
            lineHeight: 1.05,
            color: TEXT,
          },
          moment.headline,
        ),
        el(
          "div",
          {
            marginTop: 14,
            maxWidth: 900,
            textAlign: "center",
            justifyContent: "center",
            fontSize: 32,
            fontWeight: 500,
            color: SOFT,
          },
          moment.detail,
        ),
      ],
    ),
    // Whose moment it is, as the player card says it.
    el(
      "div",
      {
        position: "absolute",
        left: 64,
        right: 64,
        bottom: 64,
        justifyContent: "space-between",
        alignItems: "center",
      },
      [
        el("div", { alignItems: "center", gap: 18 }, [
          avatar(picture, moment.username, 64, { colour: accent, width: 3 }),
          el(
            "div",
            { fontSize: 32, fontWeight: 700, color: TEXT },
            moment.username,
          ),
          // The level's own picture says it already.
          ...(hero.kind === "level"
            ? []
            : [levelTag(moment.level, accent, 22)]),
        ]),
        el(
          "div",
          { fontSize: 24, fontWeight: 500, color: MUTED },
          `${host}/user/${moment.username}`,
        ),
      ],
    ),
  ]);

  return toPng(tree, { width: WIDTH, height: HEIGHT }, fontData);
};
