import type { WrappedLayout, WrappedRated } from "@playrates/shared";
import {
  coverData,
  el,
  host,
  loadFonts,
  mark,
  THEMES,
  toPng,
  type Node,
} from "../gaming25/gaming25.image.js";
import {
  formatRating,
  wrappedStats,
  type WrappedStat,
} from "./wrapped.mapper.js";
import type { PublicWrapped } from "./wrapped.service.js";

const CELL = "#1b1921";
const TEXT = "#f4f2f8";
const TEXT_SOFT = "#b9b3c7";
const TEXT_MUTED = "#7d778b";

type Fetch = typeof fetch;
type Theme = (typeof THEMES)[keyof typeof THEMES];

const STORY = { width: 1080, height: 1920 };
const WIDE = { width: 1200, height: 630 };
const SIDE = 72;

const avatarNode = (
  avatar: string | null,
  username: string,
  glow: string,
  size: number,
) =>
  avatar
    ? el(
        "img",
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          border: `3px solid rgba(${glow},0.6)`,
        },
        [],
        { src: avatar, width: size, height: size },
      )
    : el(
        "div",
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundImage: `linear-gradient(145deg, rgba(${glow},0.9), rgba(${glow},0.35))`,
          fontSize: size * 0.46,
          fontWeight: 800,
          color: "#ffffff",
        },
        username.slice(0, 1).toUpperCase(),
      );

/** The year, set big and plain. */
const yearNode = (year: number, size: number) =>
  el(
    "div",
    {
      fontSize: size,
      fontWeight: 800,
      letterSpacing: size * -0.06,
      lineHeight: 0.9,
      color: TEXT,
    },
    String(year),
  );

const coverNode = (
  game: WrappedRated,
  art: string | null,
  size: { width: number; height: number },
  radius: number,
) =>
  el(
    "div",
    {
      width: size.width,
      height: size.height,
      borderRadius: radius,
      overflow: "hidden",
      backgroundColor: CELL,
      boxShadow: "0 18px 40px rgba(0,0,0,0.5)",
      alignItems: "center",
      justifyContent: "center",
    },
    art
      ? [
          el("img", { ...size, objectFit: "cover" }, [], {
            src: art,
            ...size,
          }),
        ]
      : // No art to be had: the title in its place, so it still says
        // which game it is.
        el(
          "div",
          {
            padding: 12,
            textAlign: "center",
            fontSize: Math.round(size.width / 9),
            fontWeight: 700,
            lineHeight: 1.15,
            color: TEXT_SOFT,
          },
          game.title,
        ),
  );

const statTile = (stat: WrappedStat, theme: Theme, wide: boolean) =>
  el(
    "div",
    {
      width: wide ? STORY.width - SIDE * 2 : (STORY.width - SIDE * 2 - 20) / 2,
      flexDirection: "column",
      paddingTop: 26,
      paddingBottom: 26,
      paddingLeft: 32,
      paddingRight: 32,
      borderRadius: 24,
      backgroundColor: "rgba(255,255,255,0.045)",
      border: "1.5px solid rgba(255,255,255,0.08)",
    },
    [
      el(
        "div",
        {
          fontSize: stat.value.length > 12 ? 46 : 64,
          fontWeight: 800,
          letterSpacing: -2,
          lineHeight: 1.05,
          color: stat.key === "beat" ? theme.accent : TEXT,
          lineClamp: 1,
        },
        stat.value,
      ),
      el(
        "div",
        { marginTop: 8, fontSize: 26, fontWeight: 500, color: TEXT_SOFT },
        stat.label,
      ),
    ],
  );

const story = (
  { wrapped: w, cardTheme }: PublicWrapped,
  avatar: string | null,
  covers: (string | null)[],
): Node => {
  const theme = THEMES[cardTheme];
  const stats = wrappedStats(w);
  // An odd one out takes a whole row of its own, so no tile sits alone.
  const tiles = stats.map((stat, i) =>
    statTile(stat, theme, i === stats.length - 1 && stats.length % 2 === 1),
  );
  const cover = { width: 174, height: 232 };

  return el(
    "div",
    {
      position: "relative",
      width: STORY.width,
      height: STORY.height,
      flexDirection: "column",
      paddingTop: 88,
      paddingBottom: 64,
      paddingLeft: SIDE,
      paddingRight: SIDE,
      backgroundColor: theme.ground,
      fontFamily: "Geist",
    },
    [
      el("div", { alignItems: "center", gap: 22 }, [
        avatarNode(avatar, w.username, theme.glow, 88),
        el("div", { fontSize: 36, fontWeight: 700, color: TEXT }, w.username),
      ]),
      el("div", { marginTop: 56, flexDirection: "column" }, [
        yearNode(w.year, 300),
        el(
          "div",
          { marginTop: 18, fontSize: 40, fontWeight: 700, color: TEXT_SOFT },
          "PlayRates Wrapped",
        ),
      ]),
      el("div", { marginTop: 56, flexWrap: "wrap", gap: 20 }, tiles),
      el("div", { flexGrow: 1 }),
      ...(w.topRated.length > 0
        ? [
            el(
              "div",
              { fontSize: 34, fontWeight: 700, color: theme.accent },
              "Top rated",
            ),
            el(
              "div",
              { marginTop: 22, gap: 16 },
              w.topRated.map((game, i) =>
                el("div", { flexDirection: "column", alignItems: "center" }, [
                  coverNode(game, covers[i] ?? null, cover, 14),
                  el(
                    "div",
                    {
                      marginTop: 14,
                      alignItems: "baseline",
                      fontSize: 30,
                      fontWeight: 800,
                      color: TEXT,
                    },
                    [
                      formatRating(game.rating),
                      el(
                        "span",
                        { fontSize: 20, fontWeight: 500, color: TEXT_MUTED },
                        "/10",
                      ),
                    ],
                  ),
                ]),
              ),
            ),
          ]
        : []),
      el(
        "div",
        {
          marginTop: 52,
          justifyContent: "space-between",
          alignItems: "center",
        },
        [
          mark(64),
          el(
            "div",
            { fontSize: 24, fontWeight: 500, color: TEXT_SOFT },
            `${host}/user/${w.username}/wrapped/${w.year}`,
          ),
        ],
      ),
    ],
  );
};

const wide = (
  { wrapped: w, cardTheme }: PublicWrapped,
  avatar: string | null,
  covers: (string | null)[],
): Node => {
  const theme = THEMES[cardTheme];
  const headline = wrappedStats(w)
    .filter((s) => ["played", "finished", "hours", "busiest"].includes(s.key))
    .slice(0, 3);
  const shown = w.topRated.slice(0, 3);
  const cover = { width: 150, height: 200 };

  return el(
    "div",
    {
      position: "relative",
      width: WIDE.width,
      height: WIDE.height,
      alignItems: "center",
      paddingLeft: 64,
      paddingRight: 56,
      backgroundColor: theme.ground,
      fontFamily: "Geist",
    },
    [
      el("div", { flexDirection: "column", flexGrow: 1 }, [
        el("div", { alignItems: "center", gap: 16 }, [
          avatarNode(avatar, w.username, theme.glow, 60),
          el(
            "div",
            { fontSize: 30, fontWeight: 700, color: TEXT },
            `${w.username}’s`,
          ),
        ]),
        el("div", { marginTop: 18 }, [yearNode(w.year, 150)]),
        el(
          "div",
          { marginTop: 8, fontSize: 30, fontWeight: 700, color: TEXT_SOFT },
          "PlayRates Wrapped",
        ),
        el(
          "div",
          { marginTop: 36, gap: 40 },
          headline.map((stat) =>
            el("div", { flexDirection: "column" }, [
              el(
                "div",
                {
                  fontSize: 46,
                  fontWeight: 800,
                  letterSpacing: -1.5,
                  color: TEXT,
                },
                stat.value,
              ),
              el(
                "div",
                { fontSize: 20, fontWeight: 500, color: TEXT_MUTED },
                stat.label,
              ),
            ]),
          ),
        ),
      ]),
      el("div", { flexDirection: "column", alignItems: "flex-end" }, [
        el(
          "div",
          { gap: 14 },
          shown.map((game, i) => coverNode(game, covers[i] ?? null, cover, 12)),
        ),
        el("div", { marginTop: 36, alignItems: "center", gap: 14 }, [
          el("div", { fontSize: 22, fontWeight: 500, color: TEXT_MUTED }, host),
          mark(52),
        ]),
      ]),
    ],
  );
};

/** A year in games as a PNG: a story to post, or a link's preview. */
export const renderWrapped = async (
  shown: PublicWrapped,
  layout: WrappedLayout,
  fetchImpl: Fetch = fetch,
): Promise<Buffer> => {
  const games =
    layout === "wide"
      ? shown.wrapped.topRated.slice(0, 3)
      : shown.wrapped.topRated;
  const [covers, avatar, fonts] = await Promise.all([
    Promise.all(games.map((g) => coverData(g.coverUrl, fetchImpl))),
    coverData(shown.avatarUrl, fetchImpl),
    loadFonts(),
  ]);
  return layout === "wide"
    ? toPng(wide(shown, avatar, covers), WIDE, fonts)
    : toPng(story(shown, avatar, covers), STORY, fonts);
};
