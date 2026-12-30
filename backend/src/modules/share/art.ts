import {
  LOGO_MARK,
  LOGO_WORDMARK,
  logoSvg,
  type CardThemeKey,
} from "@playrates/shared";
import {
  el,
  fetchPicture,
  heading,
  host,
  type Fetch,
  type Node,
} from "./draw.js";

// Vellum's own values (frontend/src/styles/theme.css): a picture can't
// read tokens.
export const INK = "#0f0e12";
export const TEXT = "#f4f2f8";
export const SOFT = "#cfc9da";
export const MUTED = "#9a94a8";
export const GOLD = "#f2c94c";
const SHADE_RGB = "12,11,15";

export { host };

interface Size {
  width: number;
  height: number;
}

/**
 * Each card theme as a picture wears it: its accent on the level, the
 * avatar's ring and the ratings, and a faint wash of its colour over the
 * art. The default is the brand's own iris, with no wash and its level in
 * the site's gold; a theme someone chose keeps its own colour throughout.
 */
export const ACCENTS: Record<
  CardThemeKey,
  { accent: string; level?: string; tint?: [number, number, number] }
> = {
  default: { accent: "#a08bff", level: "#ffc933" },
  gold: { accent: GOLD, tint: [242, 201, 76] },
  holo: { accent: "#9fe8ff", tint: [120, 220, 255] },
  retro: { accent: "#ff8438", tint: [255, 132, 56] },
  night: { accent: "#7fa8ff", tint: [70, 120, 255] },
  synthwave: { accent: "#ff5fd9", tint: [255, 70, 200] },
};

/** The colour a theme puts someone's level in. */
export const levelColour = (theme: CardThemeKey): string =>
  ACCENTS[theme].level ?? ACCENTS[theme].accent;

/** A cover placed on the ground, for the walls of covers. */
export interface Placed {
  url: string | null;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GroundOptions {
  /** A game's wide art, cropped to fill; or a wall of covers on ink. */
  art?: string | null;
  wall?: Placed[];
  /** The logo repeated, for what has no game's art to stand on. */
  pattern?: boolean;
  /** How far the art is darkened, 0 to 1. */
  dim?: number;
  /** Where the art starts from the left, plain ink before it. */
  artFrom?: number;
  tint?: [number, number, number];
  /** The shading over it: towards the right, or downwards, each stop
   *  an offset (0 to 1) and how much of the ink lies there. */
  shade: { to: "right" | "down"; stops: [number, number][] };
}

// The same grain on every picture: the same seed, so the same picture
// draws the same bytes and a test can compare two.
const GRAIN_TILE = 128;
let grainTile: Promise<Buffer> | undefined;
const grain = () =>
  (grainTile ??= (async () => {
    const { default: sharp } = await import("sharp");
    const raw = Buffer.alloc(GRAIN_TILE * GRAIN_TILE * 4);
    let seed = 0x2f6b3d;
    for (let i = 0; i < GRAIN_TILE * GRAIN_TILE; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const v = seed % 256;
      raw.set([v, v, v, 13], i * 4);
    }
    return sharp(raw, {
      raw: { width: GRAIN_TILE, height: GRAIN_TILE, channels: 4 },
    })
      .png()
      .toBuffer();
  })());

const shadeSvg = ({ width, height }: Size, shade: GroundOptions["shade"]) => {
  const [x2, y2] = shade.to === "right" ? [1, 0] : [0, 1];
  const stops = shade.stops
    .map(
      ([offset, alpha]) =>
        `<stop offset="${offset}" stop-color="rgb(${SHADE_RGB})" stop-opacity="${alpha}"/>`,
    )
    .join("");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="s" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops}</linearGradient></defs><rect width="100%" height="100%" fill="url(#s)"/></svg>`,
  );
};

// As frontend/src/components/ui/BrandPattern.tsx draws it on brand-ground.
const CELL = 150;
const PATTERN = { ground: "#6a44f0", deep: "#5a35dc", light: "#8465f7" };
const patternSvg = ({ width, height }: Size) => {
  const { ring, dot } = LOGO_MARK;
  const marks: string[] = [];
  for (let row = 0; row * CELL < height; row++) {
    for (let column = 0; column * CELL < width; column++) {
      const turns = (column + row) % 4;
      const lit = column === 5 && row === 1;
      const tone = turns % 2 ? PATTERN.light : PATTERN.deep;
      const x = (column + 0.5) * CELL;
      const y = (row + 0.5) * CELL;
      marks.push(
        `<g transform="translate(${x} ${y}) rotate(${turns * 90}) scale(${(0.787 * CELL) / 240}) translate(-98 -119)"><path d="${ring}" fill="${lit ? "#ffffff" : tone}"/><circle cx="${dot.x}" cy="${dot.y}" r="${dot.r}" fill="${lit ? "#ffc933" : tone}"/></g>`,
      );
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${PATTERN.ground}"/>${marks.join("")}</svg>`,
  );
};

const rounded = (width: number, height: number, radius: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" ry="${radius}"/></svg>`,
  );

/**
 * Everything behind the words, as one JPEG: the art (darkened, washed in
 * the theme) or a wall of covers, the shading and the grain. Drawn here
 * rather than by satori, which would carry each layer as its own picture
 * through the SVG. Art that can't be had leaves plain ink.
 */
export const ground = async (
  size: Size,
  options: GroundOptions,
  fetchImpl: Fetch,
): Promise<string> => {
  const { default: sharp } = await import("sharp");
  const layers: {
    input: Buffer;
    left?: number;
    top?: number;
    tile?: boolean;
    blend?: "soft-light";
  }[] = [];
  let base = sharp({
    create: { ...size, channels: 3, background: INK },
  });

  const art = options.art
    ? await fetchPicture(options.art, fetchImpl, "1080p")
    : null;
  if (art) {
    const left = options.artFrom ?? 0;
    try {
      const drawn = await sharp(art.bytes)
        .resize(size.width - left, size.height, { fit: "cover" })
        .modulate({ brightness: 1 - (options.dim ?? 0.5), saturation: 0.9 })
        .toBuffer();
      if (left > 0) layers.push({ input: drawn, left, top: 0 });
      else base = sharp(drawn);
    } catch {
      // Not a picture after all: the ink stays.
    }
  }
  if (options.tint) {
    const [r, g, b] = options.tint;
    layers.push({
      input: await sharp({
        create: {
          ...size,
          channels: 4,
          background: { r, g, b, alpha: 0.16 },
        },
      })
        .png()
        .toBuffer(),
      blend: "soft-light",
    });
  }

  if (options.pattern) {
    layers.push({ input: patternSvg(size), left: 0, top: 0 });
  }

  const covers = await Promise.all(
    (options.wall ?? []).map(async (placed) => {
      const picture = await fetchPicture(placed.url, fetchImpl);
      if (!picture) return null;
      try {
        const input = await sharp(picture.bytes)
          .resize(Math.round(placed.width), Math.round(placed.height), {
            fit: "cover",
          })
          .composite([
            {
              input: rounded(
                Math.round(placed.width),
                Math.round(placed.height),
                8,
              ),
              blend: "dest-in",
            },
          ])
          .png()
          .toBuffer();
        return { placed, input };
      } catch {
        return null;
      }
    }),
  );
  for (const cover of covers) {
    if (!cover) continue;
    // A cover hanging off the edge is cut to the canvas, as sharp won't
    // place anything outside it.
    const { placed, input } = cover;
    const left = Math.round(placed.left);
    const top = Math.round(placed.top);
    const cropTop = Math.max(0, -top);
    const cropLeft = Math.max(0, -left);
    const width = Math.min(
      Math.round(placed.width) - cropLeft,
      size.width - Math.max(left, 0),
    );
    const height = Math.min(
      Math.round(placed.height) - cropTop,
      size.height - Math.max(top, 0),
    );
    if (width <= 0 || height <= 0) continue;
    layers.push({
      input:
        cropTop || cropLeft || width < placed.width || height < placed.height
          ? await sharp(input)
              .extract({ left: cropLeft, top: cropTop, width, height })
              .toBuffer()
          : input,
      left: Math.max(left, 0),
      top: Math.max(top, 0),
    });
  }

  layers.push(
    { input: shadeSvg(size, options.shade), left: 0, top: 0 },
    { input: await grain(), tile: true, left: 0, top: 0 },
  );
  // Flattened once first: sharp composites over the source's own pixels,
  // and a resized source keeps its first size until it's written out.
  const flat = await base.jpeg({ quality: 95 }).toBuffer();
  const jpeg = await sharp(flat)
    .composite(layers)
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
};

/** The canvas: its ground filling it, the rest laid over. */
export const canvas = (size: Size, groundUri: string, children: Node[]) =>
  el(
    "div",
    {
      position: "relative",
      ...size,
      backgroundColor: INK,
      fontFamily: "Geist",
    },
    [
      el("img", { position: "absolute", left: 0, top: 0, ...size }, [], {
        src: groundUri,
        ...size,
      }),
      ...children,
    ],
  );

export const SHADOW =
  "0 24px 48px rgba(0,0,0,0.55), 0 4px 10px rgba(0,0,0,0.4)";

/** A cover, or where it would be: the title in a dark well. */
export const coverNode = (
  src: string | null,
  title: string,
  style: Record<string, unknown> & Size,
  radius = 10,
) =>
  src
    ? el("img", { borderRadius: radius, objectFit: "cover", ...style }, [], {
        src,
        width: style.width,
        height: style.height,
      })
    : el(
        "div",
        {
          borderRadius: radius,
          backgroundColor: "#1b1921",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          textAlign: "center",
          fontSize: Math.max(14, Math.round(style.width / 9)),
          fontWeight: 700,
          lineHeight: 1.15,
          color: SOFT,
          ...style,
        },
        title,
      );

/**
 * A rating as RatingBadge sets it: the figure in the accent, "/10"
 * smaller and muted beside it, in the site's mono.
 */
export const score = (figure: string, accent: string, size: number) =>
  el(
    "div",
    {
      alignItems: "baseline",
      fontFamily: "Geist Mono",
      fontWeight: 600,
      fontSize: size,
      lineHeight: 1,
      letterSpacing: -size * 0.03,
    },
    [
      el("span", { color: accent }, figure),
      el(
        "span",
        { color: MUTED, fontSize: size * 0.72, fontWeight: 500 },
        "/10",
      ),
    ],
  );

/** A figure and what it counts. */
export const stat = (
  figure: string,
  label: string,
  size = 44,
  /** For an equal share of its row, centred in it. */
  column?: { flex: number; alignItems: string },
) =>
  el("div", { flexDirection: "column", gap: 4, ...column }, [
    el(
      "div",
      {
        fontSize: size,
        fontWeight: 800,
        color: TEXT,
        letterSpacing: -1,
        lineHeight: 1,
      },
      figure,
    ),
    el(
      "div",
      { fontSize: Math.round(size * 0.42), fontWeight: 500, color: MUTED },
      label,
    ),
  ]);

const WORDMARK = `data:image/svg+xml;base64,${Buffer.from(
  logoSvg("wordmark", "dark"),
).toString("base64")}`;
// How far the wordmark's "l" stands over the ring, and its letters' foot,
// in the logo's own units.
const [, WORDMARK_TOP] = LOGO_WORDMARK.viewBox.split(" ").map(Number);
const WORDMARK_BASELINE = 233.4;
// Geist's descent in a line as tall as its type.
const GEIST_FOOT = 0.145;

/**
 * The wordmark, its ring this tall, with what the picture is beside it.
 * The box is the ring's own height, so a layout lines up on the letters
 * and the tail of the "y" hangs below.
 */
export const signature = (size = 30, extra?: string) => {
  const unit = size / LOGO_MARK.height;
  const type = Math.round(size * 0.66);
  const width = LOGO_WORDMARK.width * unit;
  const height = LOGO_WORDMARK.height * unit;
  return el(
    "div",
    { height: size, alignItems: "flex-end", gap: Math.round(size * 0.32) },
    [
      el("div", { position: "relative", width, height: size }, [
        el(
          "img",
          {
            position: "absolute",
            left: 0,
            top: WORDMARK_TOP! * unit,
            width,
            height,
          },
          [],
          { src: WORDMARK, width, height },
        ),
      ]),
      ...(extra
        ? [
            el(
              "div",
              {
                fontSize: type,
                lineHeight: 1,
                fontWeight: 500,
                color: MUTED,
                marginBottom:
                  (LOGO_MARK.height - WORDMARK_BASELINE) * unit -
                  type * GEIST_FOOT,
              },
              extra,
            ),
          ]
        : []),
    ],
  );
};

/** A small line over a title. */
export const eyebrow = (text: string, size = 26) =>
  el(
    "div",
    { fontSize: size, fontWeight: 500, color: SOFT, lineClamp: 1 },
    text,
  );

/** A long title steps down rather than running off the picture. */
export const titleSize = (text: string) =>
  text.length > 30 ? 52 : text.length > 18 ? 62 : 76;

export const title = (text: string, size = titleSize(text)) =>
  el(
    "div",
    {
      ...heading(size),
      color: TEXT,
      lineHeight: 1.06,
      lineClamp: 3,
    },
    text,
  );

// Lucide's crown, the mark the page puts on the favourite game.
const CROWN =
  "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z";

/** The favourite's medal, centred on a point: always gold, whatever the
 *  theme, as the crown is the favourite's own. */
export const medal = (x: number, y: number, d: number) =>
  el(
    "div",
    {
      position: "absolute",
      left: x - d / 2,
      top: y - d / 2,
      width: d,
      height: d,
      borderRadius: d / 2,
      backgroundColor: GOLD,
      alignItems: "center",
      justifyContent: "center",
      boxShadow: "0 2px 6px rgba(0,0,0,0.5)",
    },
    [
      el(
        "svg",
        { width: d / 2, height: d / 2 },
        [
          el("path", {}, [], { d: CROWN }),
          el("path", {}, [], { d: "M5 21h14" }),
        ],
        {
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: INK,
          strokeWidth: 2.5,
          strokeLinecap: "round",
          strokeLinejoin: "round",
        },
      ),
    ],
  );

/** A round picture of someone, or their initial where they have none. */
export const avatar = (
  src: string | null,
  username: string,
  size: number,
  ring?: { colour: string; width: number },
) =>
  src
    ? el(
        "img",
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          objectFit: "cover",
          ...(ring ? { border: `${ring.width}px solid ${ring.colour}` } : {}),
        },
        [],
        { src, width: size, height: size },
      )
    : el(
        "div",
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#2a2733",
          fontSize: Math.round(size * 0.46),
          fontWeight: 800,
          color: TEXT,
          ...(ring ? { border: `${ring.width}px solid ${ring.colour}` } : {}),
        },
        username.slice(0, 1).toUpperCase(),
      );

/** A level, as a tag in the theme's level colour. */
export const levelTag = (level: number, theme: CardThemeKey, size = 24) =>
  el(
    "div",
    {
      fontSize: size,
      fontWeight: 700,
      color: INK,
      backgroundColor: levelColour(theme),
      paddingTop: size * 0.25,
      paddingBottom: size * 0.25,
      paddingLeft: size * 0.5,
      paddingRight: size * 0.5,
      borderRadius: 6,
    },
    `Level ${level}`,
  );
