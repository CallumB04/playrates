import {
  GAMING_25_CENTRE,
  GAMING_25_SIZE,
  type CardThemeKey,
  type Gaming25ImageLayout,
} from "@playrates/shared";
import type { Gaming25Cells } from "./gaming25.service.js";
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
  GOLD,
  MUTED,
  SOFT,
  TEXT,
  canvas,
  ground,
  medal,
  signature,
} from "../share/art.js";

// Kept where they were for the pictures and tests that import them here.
export {
  coverData,
  coverSize,
  el,
  host,
  loadFonts,
  mark,
  toPng,
} from "../share/draw.js";
export type { Fetch, Node } from "../share/draw.js";

const COLUMNS = 5;
const COVER_RATIO = 4 / 3;

interface Box {
  width: number;
  height: number;
}

export interface Gaming25Geometry {
  canvas: Box;
  /** The margin kept on every side. */
  margin: number;
  /** The grid's top left corner. */
  origin: { x: number; y: number };
  /** Between columns and between rows. */
  gap: { x: number; y: number };
  /** Each place in the grid: a cover and, under it, its label. */
  cell: Box;
  cover: Box;
  /** Room under each cover for its label; 0 shows none. */
  label: number;
}

/** Between a cover and its label. */
const LABEL_GAP = 8;

/**
 * Where everything sits. Portrait is Instagram's tallest feed post, with
 * each cover labelled as the page has it; wide is a link preview, where
 * the grid sits beside the title and is too small to label.
 */
export const gaming25Geometry = (
  layout: Gaming25ImageLayout,
): Gaming25Geometry => {
  if (layout === "wide") {
    const canvas = { width: 1200, height: 630 };
    const margin = 40;
    const gap = 8;
    const height = (canvas.height - margin * 2 - gap * (COLUMNS - 1)) / COLUMNS;
    const cover = { width: height / COVER_RATIO, height };
    const gridW = cover.width * COLUMNS + gap * (COLUMNS - 1);
    return {
      canvas,
      margin,
      origin: { x: canvas.width - margin - gridW, y: margin },
      gap: { x: gap, y: gap },
      cell: cover,
      cover,
      label: 0,
    };
  }

  // Laid out from the canvas down: a header, then five rows that each
  // hold a cover and two lines of label, with the same margin all round.
  const canvas = { width: 1080, height: 1350 };
  const margin = 64;
  const top = 196;
  const label = 46;
  const gapY = 14;
  const coverH = Math.floor(
    (canvas.height - top - margin - gapY * (COLUMNS - 1)) / COLUMNS -
      label -
      LABEL_GAP,
  );
  const pitch = (canvas.width - margin * 2) / COLUMNS;
  return {
    canvas,
    margin,
    origin: { x: margin, y: top },
    gap: { x: 0, y: gapY },
    cell: { width: pitch, height: coverH + LABEL_GAP + label },
    cover: { width: Math.round(coverH / COVER_RATIO), height: coverH },
    label,
  };
};

/** Each place in the grid, where it sits on the canvas. */
const places = (g: Gaming25Geometry) =>
  Array.from({ length: GAMING_25_SIZE }, (_, i) => {
    const x = g.origin.x + (i % COLUMNS) * (g.cell.width + g.gap.x);
    const y = g.origin.y + Math.floor(i / COLUMNS) * (g.cell.height + g.gap.y);
    return { x, y, centre: x + g.cell.width / 2 };
  });

const coverAt = (
  g: Gaming25Geometry,
  left: number,
  top: number,
  art: string | null,
  favourite: boolean,
): Node => {
  const radius = g.label ? 8 : 5;
  const box = {
    position: "absolute",
    left,
    top,
    width: g.cover.width,
    height: g.cover.height,
    borderRadius: radius,
  };
  if (!art) {
    // Hollow and dashed, as on the page, so it reads as empty.
    return el("div", {
      ...box,
      border: `2px dashed ${favourite ? GOLD : "rgba(255,255,255,0.22)"}`,
    });
  }
  return el(
    "img",
    {
      ...box,
      objectFit: "cover",
      boxShadow: "0 8px 18px rgba(0,0,0,0.5)",
      ...(favourite ? { border: `${g.label ? 4 : 3}px solid ${GOLD}` } : {}),
    },
    [],
    { src: art, width: g.cover.width, height: g.cover.height },
  );
};

const gridNodes = (
  g: Gaming25Geometry,
  cells: Gaming25Cells["cells"],
  covers: (string | null)[],
): Node[] =>
  places(g).flatMap((place, i) => {
    const cell = cells[i];
    if (!cell) return [];
    const favourite = cell.category === GAMING_25_CENTRE;
    const left = place.centre - g.cover.width / 2;
    return [
      coverAt(g, left, place.y, covers[i] ?? null, favourite),
      ...(g.label
        ? [
            // Bounded to its own column, so a long one wraps rather than
            // running into its neighbour or off the edge.
            el(
              "div",
              {
                position: "absolute",
                left: place.x + 6,
                top: place.y + g.cover.height + LABEL_GAP,
                width: g.cell.width - 12,
                height: g.label,
                justifyContent: "center",
                alignItems: "flex-start",
                textAlign: "center",
                fontSize: 18,
                lineHeight: 1.2,
                fontWeight: 700,
                color: favourite ? GOLD : SOFT,
                overflow: "hidden",
              },
              cell.label,
            ),
          ]
        : []),
      ...(favourite ? [medal(place.centre, place.y, g.label ? 28 : 22)] : []),
    ];
  });

/** The art behind the grid: the favourite's, or the first game's. */
const artOf = (grid: Gaming25Cells) => {
  const centre = grid.cells.find((c) => c.category === GAMING_25_CENTRE)?.game;
  const any = grid.cells.find((c) => c.game)?.game;
  const game = centre ?? any;
  return game ? (game.artworkUrl ?? game.coverUrl) : null;
};

const favouriteLine = (grid: Gaming25Cells) => {
  const centre = grid.cells.find((c) => c.category === GAMING_25_CENTRE)?.game;
  return centre
    ? `Favourite: ${centre.title}`
    : `${grid.pickCount} of ${GAMING_25_SIZE} picked`;
};

const portrait = (
  g: Gaming25Geometry,
  grid: Gaming25Cells,
  covers: (string | null)[],
  back: string,
): Node =>
  canvas(g.canvas, back, [
    el(
      "div",
      {
        position: "absolute",
        left: g.margin,
        top: g.margin,
        right: g.margin,
        justifyContent: "space-between",
        alignItems: "flex-end",
      },
      [
        el("div", { flexDirection: "column", gap: 4 }, [
          el(
            "div",
            { fontSize: 30, fontWeight: 500, color: SOFT },
            `${grid.username}’s`,
          ),
          el(
            "div",
            {
              fontSize: 76,
              fontWeight: 800,
              color: TEXT,
              letterSpacing: -3,
              lineHeight: 1,
            },
            "Gaming 25",
          ),
        ]),
        signature(44),
      ],
    ),
    ...gridNodes(g, grid.cells, covers),
  ]);

const wide = (
  g: Gaming25Geometry,
  grid: Gaming25Cells,
  covers: (string | null)[],
  back: string,
): Node =>
  canvas(g.canvas, back, [
    ...gridNodes(g, grid.cells, covers),
    el(
      "div",
      {
        position: "absolute",
        left: 64,
        top: g.margin,
        bottom: g.margin,
        width: g.origin.x - 64 - 40,
        flexDirection: "column",
        justifyContent: "space-between",
      },
      [
        el("div", {}),
        el("div", { flexDirection: "column", gap: 6 }, [
          el(
            "div",
            { fontSize: 32, fontWeight: 500, color: SOFT },
            `${grid.username}’s`,
          ),
          el(
            "div",
            { fontSize: 84, fontWeight: 800, color: TEXT, letterSpacing: -3 },
            "Gaming 25",
          ),
          el(
            "div",
            {
              fontSize: 26,
              fontWeight: 500,
              color: MUTED,
              marginTop: 8,
              lineClamp: 2,
            },
            favouriteLine(grid),
          ),
        ]),
        signature(36),
      ],
    ),
  ]);

/** The grid as a picture, to post or to preview a link with. The owner's
 *  theme washes the art; the favourite stays gold whatever it is. */
export const renderGaming25 = async (
  grid: Gaming25Cells,
  layout: Gaming25ImageLayout,
  fetchImpl: Fetch = fetch,
  theme: CardThemeKey = "default",
  format: PictureFormat = "png",
): Promise<Buffer> => {
  const g = gaming25Geometry(layout);
  const [covers, back, fontData] = await Promise.all([
    Promise.all(
      grid.cells.map((cell) => coverData(cell.game?.coverUrl, fetchImpl)),
    ),
    ground(
      g.canvas,
      layout === "wide"
        ? {
            art: artOf(grid),
            dim: 0.55,
            tint: ACCENTS[theme].tint,
            shade: {
              to: "right",
              stops: [
                [0, 0.9],
                [0.45, 0.65],
                [1, 0.35],
              ],
            },
          }
        : {
            art: artOf(grid),
            dim: 0.5,
            tint: ACCENTS[theme].tint,
            shade: {
              to: "down",
              stops: [
                [0, 0.6],
                [1, 0.8],
              ],
            },
          },
      fetchImpl,
    ),
    loadFonts(),
  ]);
  const tree =
    layout === "wide"
      ? wide(g, grid, covers, back)
      : portrait(g, grid, covers, back);
  return encode(await toPng(tree, g.canvas, fontData), format);
};
