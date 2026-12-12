import {
  CARD_THEME_KEYS,
  TIERS,
  type CardThemeKey,
  type GameListDetail,
  type GameListEntry,
  type Tier,
} from "@playrates/shared";
import {
  coverData,
  el,
  host,
  loadFonts,
  toPng,
  mark,
  THEMES,
  type Node,
} from "../gaming25/gaming25.image.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";

const WIDTH = 1080;
const HEIGHT = 1350;
const SIDE = 64;
const GAP = 20;
const COVER_RATIO = 4 / 3;
// What's left for the covers under the longest title, two lines of it.
const MOSAIC = { width: WIDTH - SIDE * 2, height: 840 };
// One or two covers alone would fill the picture edge to edge.
const MAX_COVER_WIDTH = 480;

const CELL = "#1b1921";
const TEXT = "#f4f2f8";
const TEXT_SOFT = "#b9b3c7";
const TEXT_MUTED = "#7d778b";

type Fetch = typeof fetch;

/** The owner's card theme, which a picture of theirs is drawn in. */
export const ownerTheme = async (
  profiles: Pick<ProfilesRepository, "findByUsername"> | undefined,
  username: string,
): Promise<CardThemeKey> => {
  const theme = (await profiles?.findByUsername(username))?.card_theme;
  return CARD_THEME_KEYS.includes(theme as CardThemeKey)
    ? (theme as CardThemeKey)
    : "default";
};

/**
 * The games the picture shows. A ranked list shows its top, in order; any
 * other leads with the covers its owner picked, as its card does.
 */
export const shareGames = (
  list: Pick<GameListDetail, "ranked" | "coverGameIds" | "games">,
  max: number,
): GameListEntry[] => {
  if (list.ranked) return list.games.slice(0, max);
  const picked = (list.coverGameIds ?? []).flatMap(
    (id) => list.games.find((entry) => entry.game.id === id) ?? [],
  );
  const rest = list.games.filter((entry) => !picked.includes(entry));
  return [...picked, ...rest].slice(0, max);
};

export interface Mosaic {
  columns: number;
  rows: number;
  cover: { width: number; height: number };
}

/** Full rows only: a gap in the grid reads as a game gone missing. */
export const mosaicFor = (count: number): Mosaic => {
  const [columns, rows] =
    count >= 6 ? [3, 2] : count >= 4 ? [2, 2] : [Math.max(count, 1), 1];
  const width = Math.min(
    MAX_COVER_WIDTH,
    (MOSAIC.width - GAP * (columns - 1)) / columns,
    ((MOSAIC.height - GAP * (rows - 1)) / rows) / COVER_RATIO,
  );
  return {
    columns,
    rows,
    cover: {
      width: Math.floor(width),
      height: Math.floor(width * COVER_RATIO),
    },
  };
};

// The board's rows: as on the site, its tiers in their own hues, the
// letter dark on each. The tray of unplaced games stays off the picture.
const TIER_HUE: Record<Tier, string> = {
  s: "#ff8591",
  a: "#ffb575",
  b: "#ffdb75",
  c: "#dcef7c",
  d: "#98e09c",
  f: "#8dbaff",
};
const TIER_INK = "#1a1220";
const BOARD = { width: WIDTH - SIDE * 2, height: 820, gap: 10, plate: 104 };
const TIER_COVER = (() => {
  const height = Math.floor(
    (BOARD.height - BOARD.gap * (TIERS.length - 1)) / TIERS.length - 16,
  );
  return { width: Math.floor(height / COVER_RATIO), height };
})();
const TIER_GAP = 10;
/** As many covers as fit beside the plate. */
export const TIER_ROW_MAX = Math.floor(
  (BOARD.width - BOARD.plate - 16 + TIER_GAP) / (TIER_COVER.width + TIER_GAP),
);

export interface TierRowShown {
  tier: Tier;
  games: GameListEntry[];
  /** Left off the end, said as "+3". */
  more: number;
}

/** Each tier's games as the picture shows them: as many as fit, the
 *  last place going to "+N" when there are more. */
export const tierRows = (
  games: GameListEntry[],
  max: number = TIER_ROW_MAX,
): TierRowShown[] =>
  TIERS.map((tier) => {
    const all = games.filter((entry) => entry.tier === tier);
    if (all.length <= max) return { tier, games: all, more: 0 };
    return {
      tier,
      games: all.slice(0, max - 1),
      more: all.length - (max - 1),
    };
  });

const tierCover = (entry: GameListEntry, art: string | null): Node =>
  el(
    "div",
    {
      width: TIER_COVER.width,
      height: TIER_COVER.height,
      borderRadius: 8,
      overflow: "hidden",
      backgroundColor: CELL,
      boxShadow: "0 10px 22px rgba(0,0,0,0.45)",
      alignItems: "center",
      justifyContent: "center",
    },
    art
      ? [
          el(
            "img",
            {
              width: TIER_COVER.width,
              height: TIER_COVER.height,
              objectFit: "cover",
            },
            [],
            { src: art, width: TIER_COVER.width, height: TIER_COVER.height },
          ),
        ]
      : el(
          "div",
          {
            padding: 8,
            textAlign: "center",
            fontSize: 15,
            fontWeight: 700,
            lineHeight: 1.15,
            color: TEXT_SOFT,
          },
          entry.game.title,
        ),
  );

const tierBoard = (rows: TierRowShown[], art: Map<number, string | null>) =>
  el(
    "div",
    {
      flexDirection: "column",
      width: BOARD.width,
      borderRadius: 20,
      overflow: "hidden",
      border: "1.5px solid rgba(255,255,255,0.09)",
      backgroundColor: "rgba(255,255,255,0.025)",
    },
    rows.map((row, i) =>
      el(
        "div",
        {
          height:
            (BOARD.height - BOARD.gap * (TIERS.length - 1)) / TIERS.length,
          marginTop: i === 0 ? 0 : BOARD.gap,
          alignItems: "stretch",
          backgroundColor: `${TIER_HUE[row.tier]}12`,
        },
        [
          el(
            "div",
            {
              width: BOARD.plate,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: TIER_HUE[row.tier],
              backgroundImage:
                "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.05) 55%, rgba(0,0,0,0.1) 100%)",
              fontSize: 58,
              fontWeight: 800,
              letterSpacing: -1.5,
              color: TIER_INK,
            },
            row.tier.toUpperCase(),
          ),
          el("div", { alignItems: "center", gap: TIER_GAP, paddingLeft: 16 }, [
            ...row.games.map((entry) =>
              tierCover(entry, art.get(entry.game.id) ?? null),
            ),
            ...(row.more > 0
              ? [
                  el(
                    "div",
                    {
                      width: TIER_COVER.width,
                      height: TIER_COVER.height,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      border: "1.5px solid rgba(255,255,255,0.14)",
                      fontSize: 26,
                      fontWeight: 700,
                      color: TEXT_SOFT,
                    },
                    `+${row.more}`,
                  ),
                ]
              : []),
          ]),
        ],
      ),
    ),
  );

const titleSize = (name: string) =>
  name.length <= 18 ? 84 : name.length <= 34 ? 68 : 56;

const rankBadge = (rank: number, accent: string) =>
  el(
    "div",
    {
      position: "absolute",
      top: 12,
      left: 12,
      height: 46,
      minWidth: 46,
      paddingLeft: 14,
      paddingRight: 14,
      borderRadius: 23,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(10,9,14,0.84)",
      border: "1.5px solid rgba(255,255,255,0.14)",
      fontSize: 24,
      fontWeight: 800,
      color: TEXT,
    },
    [el("span", { color: accent, marginRight: 1 }, "#"), String(rank)],
  );

const coverNode = (
  mosaic: Mosaic,
  entry: GameListEntry | null,
  art: string | null,
  ranked: boolean,
  accent: string,
): Node => {
  const { width, height } = mosaic.cover;
  const inner = art
    ? el("img", { width, height, objectFit: "cover" }, [], {
        src: art,
        width,
        height,
      })
    : // No art to be had: the title in its place, so the slot still says
      // which game it is. A list with no games gets hollow ones.
      el(
        "div",
        {
          width,
          height,
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          textAlign: "center",
          fontSize: 26,
          fontWeight: 700,
          lineHeight: 1.2,
          color: TEXT_SOFT,
          borderRadius: 16,
          border: entry ? "none" : "2px dashed #3a3644",
        },
        entry?.game.title ?? "",
      );
  return el(
    "div",
    {
      position: "relative",
      width,
      height,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: entry ? CELL : "transparent",
      boxShadow: entry ? "0 18px 40px rgba(0,0,0,0.5)" : "none",
    },
    [inner, ...(ranked && entry ? [rankBadge(entry.rank, accent)] : [])],
  );
};

const avatarNode = (avatar: string | null, username: string, glow: string) =>
  avatar
    ? el("img", { width: 72, height: 72, borderRadius: 36 }, [], {
        src: avatar,
        width: 72,
        height: 72,
      })
    : el(
        "div",
        {
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: "center",
          justifyContent: "center",
          backgroundImage: `linear-gradient(145deg, rgba(${glow},0.9), rgba(${glow},0.35))`,
          fontSize: 34,
          fontWeight: 800,
          color: "#ffffff",
        },
        username.slice(0, 1).toUpperCase(),
      );

/** A public list as a picture to post: its name, its owner, its covers. */
export const renderListImage = async (
  list: GameListDetail,
  fetchImpl: Fetch = fetch,
  themeKey: CardThemeKey = "default",
): Promise<Buffer> => {
  const theme = THEMES[themeKey];
  const tiered = list.kind === "tier";
  const rows = tiered ? tierRows(list.games) : [];
  const mosaic = mosaicFor(list.games.length);
  const shown = tiered
    ? rows.flatMap((row) => row.games)
    : shareGames(list, mosaic.columns * mosaic.rows);
  const [covers, avatar, fontData] = await Promise.all([
    Promise.all(
      shown.map((entry) => coverData(entry.game.coverUrl, fetchImpl)),
    ),
    coverData(list.owner.avatarUrl, fetchImpl),
    loadFonts(),
  ]);
  const slots = Array.from(
    { length: mosaic.columns * mosaic.rows },
    (_, i) => i,
  );
  const count = list.gameCount;

  const tree: Node = el(
    "div",
    {
      position: "relative",
      width: WIDTH,
      height: HEIGHT,
      flexDirection: "column",
      paddingTop: 56,
      paddingLeft: SIDE,
      paddingRight: SIDE,
      paddingBottom: 40,
      backgroundColor: theme.ground,
      backgroundImage: `radial-gradient(ellipse at 50% 0%, rgba(${theme.glow},0.34) 0%, rgba(${theme.glow},0) 62%)`,
      fontFamily: "Geist",
    },
    [
      el("div", { alignItems: "center", justifyContent: "space-between" }, [
        el("div", { alignItems: "center", gap: 18 }, [
          avatarNode(avatar, list.owner.username, theme.glow),
          el("div", { flexDirection: "column" }, [
            el(
              "div",
              { fontSize: 22, fontWeight: 500, color: TEXT_MUTED },
              tiered ? "A tier list by" : "A list by",
            ),
            el(
              "div",
              { fontSize: 32, fontWeight: 700, color: TEXT, marginTop: 2 },
              list.owner.username,
            ),
          ]),
        ]),
        mark(72),
      ]),
      el(
        "div",
        {
          marginTop: 44,
          fontSize: titleSize(list.name),
          fontWeight: 800,
          letterSpacing: titleSize(list.name) * -0.035,
          lineHeight: 1.04,
          color: TEXT,
          lineClamp: 2,
        },
        list.name,
      ),
      el(
        "div",
        {
          marginTop: 18,
          alignItems: "center",
          gap: 14,
          fontSize: 26,
          fontWeight: 500,
          color: TEXT_SOFT,
        },
        [
          `${count.toLocaleString("en-GB")} ${count === 1 ? "game" : "games"}`,
          ...(list.ranked || tiered
            ? [
                el("div", { color: TEXT_MUTED }, "·"),
                el(
                  "div",
                  { color: theme.accent, fontWeight: 700 },
                  tiered ? "Tier list" : "Ranked",
                ),
              ]
            : []),
        ],
      ),
      el(
        "div",
        { flexGrow: 1, alignItems: "center", justifyContent: "center" },
        tiered
          ? [
              tierBoard(
                rows,
                new Map(
                  shown.map((entry, i) => [entry.game.id, covers[i] ?? null]),
                ),
              ),
            ]
          : [
              el(
                "div",
                {
                  width:
                    mosaic.cover.width * mosaic.columns +
                    GAP * (mosaic.columns - 1),
                  flexWrap: "wrap",
                  gap: GAP,
                },
                slots.map((i) =>
                  coverNode(
                    mosaic,
                    shown[i] ?? null,
                    covers[i] ?? null,
                    list.ranked,
                    theme.accent,
                  ),
                ),
              ),
            ],
      ),
      el(
        "div",
        {
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 22,
          fontWeight: 500,
          color: TEXT_MUTED,
        },
        [
          el("div", {}, "Make yours on PlayRates"),
          el(
            "div",
            { color: TEXT_SOFT },
            `${host}/user/${list.owner.username}/lists/${list.id}`,
          ),
        ],
      ),
    ],
  );

  return toPng(tree, { width: WIDTH, height: HEIGHT }, fontData);
};
