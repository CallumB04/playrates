import type { WrappedLayout, WrappedRated } from "@playrates/shared";
import {
  coverData,
  el,
  encode,
  loadFonts,
  toPng,
  type Fetch,
  type Node,
  type PictureFormat,
} from "../share/draw.js";
import {
  ACCENTS,
  MUTED,
  SHADOW,
  SOFT,
  TEXT,
  avatar,
  canvas,
  coverNode,
  ground,
  score,
  signature,
  stat,
} from "../share/art.js";
import {
  formatRating,
  wrappedStats,
  type WrappedStat,
} from "./wrapped.mapper.js";
import type { PublicWrapped } from "./wrapped.service.js";

const STORY = { width: 1080, height: 1920 };
const WIDE = { width: 1200, height: 630 };
const M = 72;

const yearNode = (year: number, size: number) =>
  el(
    "div",
    {
      fontSize: size,
      fontWeight: 800,
      letterSpacing: size * -0.046,
      lineHeight: 0.9,
      color: TEXT,
    },
    String(year),
  );

const whose = (shown: PublicWrapped, picture: string | null, size: number) =>
  el("div", { alignItems: "center", gap: size * 0.27 }, [
    avatar(picture, shown.wrapped.username, size),
    el(
      "div",
      { fontSize: Math.round(size * 0.52), fontWeight: 700, color: TEXT },
      `${shown.wrapped.username}’s year in games`,
    ),
  ]);

const tile = (s: WrappedStat, whole: boolean) =>
  el(
    "div",
    {
      width: whole ? STORY.width - 160 : (STORY.width - 160 - 20) / 2,
      flexDirection: "column",
      gap: 6,
      padding: "28px 32px",
      backgroundColor: "rgba(15,14,18,0.62)",
      borderRadius: 18,
      border: "1px solid rgba(255,255,255,0.08)",
    },
    [
      el(
        "div",
        {
          fontSize: s.value.length > 12 ? 46 : 60,
          fontWeight: 800,
          color: TEXT,
          letterSpacing: -1.5,
          lineHeight: 1,
          lineClamp: 1,
        },
        s.value,
      ),
      el("div", { fontSize: 28, fontWeight: 500, color: MUTED }, s.label),
    ],
  );

const story = (
  shown: PublicWrapped,
  picture: string | null,
  covers: (string | null)[],
  back: string,
): Node => {
  const w = shown.wrapped;
  const stats = wrappedStats(w);
  return canvas(STORY, back, [
    el(
      "div",
      {
        position: "absolute",
        left: 80,
        top: 110,
        right: 80,
        bottom: 100,
        flexDirection: "column",
        justifyContent: "space-between",
      },
      [
        el("div", { flexDirection: "column", gap: 24 }, [
          whose(shown, picture, 76),
          yearNode(w.year, 260),
        ]),
        // An odd one out takes a whole row of its own, so no tile sits
        // alone.
        el(
          "div",
          { flexWrap: "wrap", gap: 20 },
          stats.map((s, i) =>
            tile(s, i === stats.length - 1 && stats.length % 2 === 1),
          ),
        ),
        w.topRated.length > 0
          ? el("div", { flexDirection: "column", gap: 20 }, [
              el(
                "div",
                { fontSize: 30, fontWeight: 700, color: SOFT },
                "Top rated",
              ),
              el(
                "div",
                { gap: 16 },
                w.topRated.map((game: WrappedRated, i) =>
                  el(
                    "div",
                    { flexDirection: "column", gap: 10, alignItems: "center" },
                    [
                      coverNode(covers[i] ?? null, game.title, {
                        width: 170,
                        height: 227,
                        boxShadow: SHADOW,
                      }),
                      score(
                        formatRating(game.rating),
                        ACCENTS.default.accent,
                        32,
                      ),
                    ],
                  ),
                ),
              ),
            ])
          : el("div", {}),
        signature(52, `Wrapped ${w.year}`),
      ],
    ),
  ]);
};

const wide = (
  shown: PublicWrapped,
  picture: string | null,
  covers: (string | null)[],
  back: string,
): Node => {
  const w = shown.wrapped;
  const headline = wrappedStats(w)
    .filter((s) => ["played", "finished", "hours", "busiest"].includes(s.key))
    .slice(0, 3);
  const top = w.topRated.slice(0, 3);
  return canvas(WIDE, back, [
    el(
      "div",
      {
        position: "absolute",
        left: M,
        top: M,
        bottom: M,
        width: 560,
        flexDirection: "column",
        justifyContent: "space-between",
      },
      [
        whose(shown, picture, 52),
        yearNode(w.year, 150),
        el(
          "div",
          { gap: 48 },
          headline.map((s) => stat(s.value, s.label)),
        ),
        signature(36, `Wrapped ${w.year}`),
      ],
    ),
    ...(top.length > 0
      ? [
          el(
            "div",
            {
              position: "absolute",
              right: M,
              top: 118,
              flexDirection: "column",
              gap: 18,
            },
            [
              el(
                "div",
                { fontSize: 24, fontWeight: 700, color: SOFT },
                "Top rated",
              ),
              el(
                "div",
                { gap: 16 },
                top.map((game, i) =>
                  coverNode(
                    covers[i] ?? null,
                    game.title,
                    {
                      width: 152,
                      height: 203,
                      boxShadow: SHADOW,
                    },
                    8,
                  ),
                ),
              ),
            ],
          ),
        ]
      : []),
  ]);
};

/** A year in games as a picture: a story to post, or a link's preview,
 *  over the art of the game they rated highest. */
export const renderWrapped = async (
  shown: PublicWrapped,
  layout: WrappedLayout,
  fetchImpl: Fetch = fetch,
  format: PictureFormat = "png",
): Promise<Buffer> => {
  const games =
    layout === "wide"
      ? shown.wrapped.topRated.slice(0, 3)
      : shown.wrapped.topRated;
  const size = layout === "wide" ? WIDE : STORY;
  const [covers, picture, back, fonts] = await Promise.all([
    Promise.all(games.map((g) => coverData(g.coverUrl, fetchImpl))),
    coverData(shown.avatarUrl, fetchImpl),
    ground(
      size,
      layout === "wide"
        ? {
            art: shown.art,
            dim: 0.35,
            shade: {
              to: "right",
              stops: [
                [0, 0.94],
                [0.45, 0.8],
                [1, 0.25],
              ],
            },
          }
        : {
            art: shown.art,
            dim: 0.4,
            shade: {
              to: "down",
              stops: [
                [0, 0.55],
                [0.35, 0.85],
                [1, 0.96],
              ],
            },
          },
      fetchImpl,
    ),
    loadFonts(),
  ]);
  const tree =
    layout === "wide"
      ? wide(shown, picture, covers, back)
      : story(shown, picture, covers, back);
  return encode(await toPng(tree, size, fonts), format);
};
