import { AsyncLocalStorage } from "node:async_hooks";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { SITE_ORIGIN, igdbSized, type IgdbSize } from "@playrates/shared";
import { woffToSfnt } from "../../lib/woff.js";

// The brand's iris and ember (frontend/src/styles/theme.css): a picture
// can't read tokens.
const IRIS = "#6a44f0";
const IRIS_LIGHT = "#8f74ff";
const IRIS_DEEP = "#4a2bc4";
const EMBER = "#ff8438";

/** IGDB serves any size from the same image id; the grid needs a small
 *  one, and 25 of the large ones would be slow to fetch and to draw. */
export const coverSize = (url: string): string => igdbSized(url, "cover_big");

export type Fetch = typeof fetch;

const COVER_TIMEOUT_MS = 4000;
const COVER_TRIES = 2;

const drawing = new AsyncLocalStorage<{ complete: boolean }>();

/**
 * Draws a picture and says whether all its art came. One missing a cover
 * that was only slow is worth showing now, but not worth keeping: a
 * versioned picture is cached for a year.
 */
export const drawn = async (
  render: () => Promise<Buffer>,
): Promise<{ picture: Buffer; complete: boolean }> => {
  const state = { complete: true };
  const picture = await drawing.run(state, render);
  return { picture, complete: state.complete };
};

// Worth asking again; any other refusal (a cover IGDB has taken down) is
// an answer, and the picture is as whole as it will ever be.
const passing = (status: number) =>
  status === 408 || status === 429 || status >= 500;

// What satori can draw. Anything else, a member's WebP picture included,
// draws as nothing, so it goes in as a PNG.
const DRAWABLE = /^image\/(png|jpe?g|gif)$/;

/** A picture's bytes and type, or null when it can't be had in time. A slow
 *  or failed one is asked for once more. */
export const fetchPicture = async (
  url: string | null | undefined,
  fetchImpl: Fetch,
  size: IgdbSize = "cover_big",
): Promise<{ bytes: Buffer; type: string } | null> => {
  if (!url?.startsWith("https://")) return null;
  for (let attempt = 0; attempt < COVER_TRIES; attempt++) {
    try {
      const res = await fetchImpl(igdbSized(url, size), {
        signal: AbortSignal.timeout(COVER_TIMEOUT_MS),
      });
      if (passing(res.status)) continue;
      if (!res.ok) return null;
      const type = (res.headers.get("content-type") ?? "image/jpeg")
        .split(";")[0]!
        .trim();
      if (!type.startsWith("image/")) return null;
      return { bytes: Buffer.from(await res.arrayBuffer()), type };
    } catch {
      // Too slow, or the connection dropped: round again.
    }
  }
  const state = drawing.getStore();
  if (state) state.complete = false;
  return null;
};

/** A cover as a data URI, or null when it can't be had in time: a missing
 *  cover is an empty well, not a failed picture. */
export const coverData = async (
  url: string | null | undefined,
  fetchImpl: Fetch,
  size: IgdbSize = "cover_big",
): Promise<string | null> => {
  const picture = await fetchPicture(url, fetchImpl, size);
  if (!picture) return null;
  if (DRAWABLE.test(picture.type)) {
    return `data:${picture.type};base64,${picture.bytes.toString("base64")}`;
  }
  try {
    const { default: sharp } = await import("sharp");
    const png = await sharp(picture.bytes).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
};

const require = createRequire(import.meta.url);

export type Font = {
  name: string;
  data: Buffer;
  weight: 500 | 600 | 700 | 800;
};

/**
 * A tree drawn as a PNG this wide. satori and resvg load on the first
 * image rather than with the API: satori starts harfbuzz's wasm as it's
 * imported, which every cold start paid for, image or not.
 */
export const toPng = async (
  tree: unknown,
  size: { width: number; height: number },
  fonts: Font[],
): Promise<Buffer> => {
  const [{ default: satori }, { Resvg }] = await Promise.all([
    import("satori"),
    import("@resvg/resvg-js"),
  ]);
  const svg = await satori(tree as Parameters<typeof satori>[0], {
    ...size,
    fonts: fonts.map((f) => ({ ...f, style: "normal" as const })),
  });
  return new Resvg(svg, { fitTo: { mode: "width", value: size.width } })
    .render()
    .asPng();
};
const font = async (
  name: string,
  file: string,
  weight: Font["weight"],
): Promise<Font> => ({
  name,
  weight,
  data: woffToSfnt(await readFile(require.resolve(file))),
});
let fonts: Promise<Font[]> | undefined;
/** Geist for the words, and Geist Mono for ratings, as the site sets them. */
export const loadFonts = () =>
  (fonts ??= Promise.all([
    ...([500, 700, 800] as const).map((weight) =>
      font(
        "Geist",
        `@fontsource/geist/files/geist-latin-${weight}-normal.woff`,
        weight,
      ),
    ),
    ...([500, 600] as const).map((weight) =>
      font(
        "Geist Mono",
        `@fontsource/geist-mono/files/geist-mono-latin-${weight}-normal.woff`,
        weight,
      ),
    ),
  ]));

export interface Node {
  type: string;
  props: Record<string, unknown>;
}

// Satori lays out with flexbox only, so every box says so.
export const el = (
  type: string,
  style: Record<string, unknown>,
  children: unknown = [],
  props: Record<string, unknown> = {},
): Node => ({
  type,
  props: { ...props, style: { display: "flex", ...style }, children },
});

export const mark = (size: number) =>
  el(
    "div",
    {
      width: size,
      height: size,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: size * 0.24,
      backgroundImage: `linear-gradient(140deg, ${IRIS_LIGHT} 0%, ${IRIS} 50%, ${IRIS_DEEP} 100%)`,
      fontWeight: 800,
      fontSize: size * 0.48,
      letterSpacing: size * 0.48 * -0.06,
      color: "#ffffff",
    },
    ["PR", el("span", { color: EMBER }, ".")],
  );

export const host = new URL(SITE_ORIGIN).host;

export type PictureFormat = "png" | "jpg";

/** A drawn PNG as the format asked for. A link preview takes the JPEG:
 *  art and grain come to near a megabyte as a PNG, past what some apps
 *  will show. A picture to keep takes the PNG. */
export const encode = async (
  png: Buffer,
  format: PictureFormat,
): Promise<Buffer> => {
  if (format === "png") return png;
  const { default: sharp } = await import("sharp");
  return sharp(png).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
};
