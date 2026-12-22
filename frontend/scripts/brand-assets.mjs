/**
 * Draws every picture the site hands to other apps: the favicon, the
 * home-screen icons and the link-preview card. The logo itself lives in
 * shared/src/brand.ts. Run it (with shared built) after changing the logo,
 * the motto or the palette, and commit what it writes to public/. What's
 * uploaded by hand to TikTok, Discord and the rest is the brand kit,
 * marketing/brand/, which has its own build (source/build.sh).
 *
 *   npm run brand-assets -w frontend
 */
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import {
    LOGO_COLOURS,
    LOGO_MARK,
    LOGO_WORDMARK,
    logoSvg,
} from "@playrates/shared";
// The API's own unpacker: satori's draws every letter as a box with the
// fflate the security override pins. Node runs the TypeScript as it is.
import { woffToSfnt } from "../../backend/src/lib/woff.ts";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, "../public");

// The site's own values (src/styles/theme.css). A picture can't read tokens.
const INK = "#0f0e12";
const IRIS = "#6a44f0";
const TEXT = "#f4f2f8";
// The shared pictures' softer greys, which read on art as well as on ink.
const SOFT = "#cfc9da";
const MUTED = "#9a94a8";
const GOLD = LOGO_COLOURS.purple.dot;

const MOTTO = "A single home for all your games";

const font = async (name, id, weight) => ({
    name,
    weight,
    style: "normal",
    data: woffToSfnt(
        await readFile(
            require.resolve(
                `@fontsource/${id}/files/${id}-latin-${weight}-normal.woff`
            )
        )
    ),
});
const fonts = await Promise.all([
    font("Geist", "geist", 500),
    font("Readex Pro", "readex-pro", 400),
    font("Readex Pro", "readex-pro", 700),
]);

// Satori lays out with flexbox only, so every box says so.
const el = (type, style, children) => ({
    type,
    props: { style: { display: "flex", ...style }, children },
});

const svgOf = (tree, width, height) => satori(tree, { width, height, fonts });

const png = (svg, width) =>
    new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();

const dataUri = (svg) =>
    `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

const img = (svg, width, height, style = {}) => ({
    type: "img",
    props: { src: dataUri(svg), width, height, style },
});

const svgDoc = (width, height, inner) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${inner}</svg>`;

/** The mark with its top left corner here, this tall. No `dot` leaves the
 *  ring empty. */
const ring = (x, y, height, body, dot) => {
    const { x: cx, y: cy, r } = LOGO_MARK.dot;
    return (
        `<g transform="translate(${x} ${y}) scale(${height / LOGO_MARK.height})">` +
        `<path fill="${body}" d="${LOGO_MARK.ring}"/>` +
        (dot ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${dot}"/>` : "") +
        `</g>`
    );
};
const ringWidth = (height) => (height * LOGO_MARK.width) / LOGO_MARK.height;

/**
 * The app icon: the mark in white on the brand purple, its dot gold. `scale`
 * is how much of the square's height it takes, smaller for the crops that
 * cut into it; `radius` rounds the square, as a share of its side, for the
 * places nothing else will round it.
 */
const icon = (size, { scale = 0.62, radius = 0 } = {}) => {
    const height = size * scale;
    // The stem weighs the P to the left; this sets it back.
    const x = (size - ringWidth(height)) / 2 + size * 0.008;
    return svgDoc(
        size,
        size,
        `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${IRIS}"/>` +
            ring(x, (size - height) / 2, height, "#ffffff", GOLD)
    );
};

// Drawn on a 32 grid rather than scaled down, so its edges stay sharp in a
// tab strip.
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><title>PlayRates</title><rect width="32" height="32" rx="7.5" fill="${IRIS}"/><path fill="#fff" d="M6 28V14A10 10 0 1 1 16 24V19A5 5 0 1 0 11 14V28Z"/><circle cx="16" cy="14" r="2.5" fill="${GOLD}"/></svg>`;
// At 16 the ring blurs, so it's drawn again with every edge on a whole
// pixel, its dot a square of four.
const favicon16 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3.5" fill="${IRIS}"/><path fill="#fff" d="M4 14V6A4 4 0 1 1 8 10V8A2 2 0 1 0 6 6V14Z"/><rect x="7" y="5" width="2" height="2" fill="${GOLD}"/></svg>`;

/** PNG-in-ICO, which every browser that still asks for an .ico can read.
 *  Each is drawn large and brought down, which keeps the small ones crisp. */
const ico = async (sizes) => {
    const images = await Promise.all(
        sizes.map((size) =>
            sharp(Buffer.from(size === 16 ? favicon16 : favicon), {
                density: 72 * 8,
            })
                .resize(size)
                .png()
                .toBuffer()
        )
    );
    const header = Buffer.alloc(6 + 16 * images.length);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(images.length, 4);
    let offset = header.length;
    images.forEach((image, i) => {
        const at = 6 + 16 * i;
        header.writeUInt8(sizes[i], at);
        header.writeUInt8(sizes[i], at + 1);
        header.writeUInt16LE(1, at + 4);
        header.writeUInt16LE(32, at + 6);
        header.writeUInt32LE(image.length, at + 8);
        header.writeUInt32LE(offset, at + 12);
        offset += image.length;
    });
    return Buffer.concat([header, ...images]);
};

/** The wordmark as a node, its ring this tall. */
const wordmark = (height, ground, style) => {
    const unit = height / LOGO_MARK.height;
    return img(
        logoSvg("wordmark", ground),
        LOGO_WORDMARK.width * unit,
        LOGO_WORDMARK.height * unit,
        style
    );
};

// The default card's wall: well-loved covers anyone would know, on
// IGDB's image server. Each is fetched as the script runs.
const WALL = [
    "co4jni", // Elden Ring
    "cob9kr", // Hades
    "coa93h", // Stardew Valley
    "cobfzp", // Hollow Knight
    "coaarl", // The Witcher 3: Wild Hunt
    "cob9dh", // Celeste
    "co1sfj", // Disco Elysium
    "co1q1f", // Red Dead Redemption 2
    "co65ac", // Outer Wilds
    "coclf1", // Persona 5 Royal
    "co1rs4", // Portal 2
    "co2a23", // Sekiro: Shadows Die Twice
    "cob99l", // Bloodborne
    "co1mxf", // Super Mario Odyssey
    "co670h", // Baldur's Gate III
    "co2crj", // Ghost of Tsushima
    "coaknx", // Hades II
    "co1r7f", // The Last of Us
    "co6lxr", // Lies of P
    "co4tt2", // Stray
];

/** The card's ground, drawn as the API draws its shared pictures
 *  (backend/src/modules/share/art.ts): covers straight on ink, shaded to
 *  solid ink on the left, under a fine grain. */
const wallGround = async (width, height) => {
    const cw = 132;
    const ch = 176;
    const gap = 12;
    const cols = 5;
    const x0 = width - cols * (cw + gap) + gap + 40;
    const y0 = -40;
    const corner = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}"><rect width="${cw}" height="${ch}" rx="8" ry="8"/></svg>`
    );
    const layers = await Promise.all(
        WALL.map(async (id, i) => {
            const res = await fetch(
                `https://images.igdb.com/igdb/image/upload/t_cover_big/${id}.jpg`
            );
            if (!res.ok) throw new Error(`cover ${id}: ${res.status}`);
            const left = x0 + (i % cols) * (cw + gap);
            const top = y0 + Math.floor(i / cols) * (ch + gap);
            let cover = sharp(Buffer.from(await res.arrayBuffer()))
                .resize(cw, ch, { fit: "cover" })
                .composite([{ input: corner, blend: "dest-in" }]);
            // sharp places nothing past the canvas: cut to what shows.
            const cutTop = Math.max(0, -top);
            const shown = Math.min(ch - cutTop, height - Math.max(top, 0));
            cover = sharp(await cover.png().toBuffer()).extract({
                left: 0,
                top: cutTop,
                width: cw,
                height: shown,
            });
            return {
                input: await cover.png().toBuffer(),
                left,
                top: Math.max(top, 0),
            };
        })
    );
    const shade = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="0">` +
            [
                [0, 1],
                [0.4, 1],
                [0.62, 0.55],
                [1, 0.15],
            ]
                .map(
                    ([o, a]) =>
                        `<stop offset="${o}" stop-color="rgb(12,11,15)" stop-opacity="${a}"/>`
                )
                .join("") +
            `</linearGradient></defs><rect width="100%" height="100%" fill="url(#s)"/></svg>`
    );
    const tile = 128;
    const raw = Buffer.alloc(tile * tile * 4);
    let seed = 0x2f6b3d;
    for (let i = 0; i < tile * tile; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const v = seed % 256;
        raw.set([v, v, v, 13], i * 4);
    }
    const grain = await sharp(raw, {
        raw: { width: tile, height: tile, channels: 4 },
    })
        .png()
        .toBuffer();
    const jpeg = await sharp({
        create: { width, height, channels: 3, background: INK },
    })
        .composite([
            ...layers,
            { input: shade, left: 0, top: 0 },
            { input: grain, tile: true, left: 0, top: 0 },
        ])
        .jpeg({ quality: 92 })
        .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
};

/** 1200x630, the size every preview reader agrees on. */
const card = async () => {
    const width = 1200;
    const height = 630;
    const margin = 72;
    const tree = el(
        "div",
        {
            width,
            height,
            position: "relative",
            backgroundColor: INK,
            fontFamily: "Geist",
            color: TEXT,
        },
        [
            {
                type: "img",
                props: {
                    src: await wallGround(width, height),
                    width,
                    height,
                    style: {
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width,
                        height,
                    },
                },
            },
            el(
                "div",
                {
                    position: "absolute",
                    left: margin,
                    top: margin,
                    bottom: margin,
                    width: 560,
                    flexDirection: "column",
                    justifyContent: "space-between",
                },
                [
                    wordmark(46, "dark"),
                    el("div", { flexDirection: "column", gap: 18 }, [
                        el(
                            "div",
                            {
                                fontFamily: "Readex Pro",
                                fontSize: 68,
                                fontWeight: 700,
                                letterSpacing: -2,
                                lineHeight: 1.06,
                            },
                            MOTTO
                        ),
                        el(
                            "div",
                            {
                                maxWidth: 500,
                                fontSize: 28,
                                fontWeight: 500,
                                color: SOFT,
                            },
                            "Log what you play, rate it, and see what friends are into."
                        ),
                    ]),
                    el(
                        "div",
                        { fontSize: 24, fontWeight: 500, color: MUTED },
                        "playrates.app"
                    ),
                ]
            ),
        ]
    );
    return png(await svgOf(tree, width, height), width);
};
const ogCard = await card();

const site = {
    "favicon.svg": Buffer.from(favicon),
    "favicon.ico": await ico([16, 32, 48]),
    // iOS rounds it itself and wants no transparency.
    "apple-touch-icon.png": png(icon(180), 180),
    // An installed app's icon sits on a desktop with nothing to round it.
    "icon-192.png": png(icon(192, { radius: 0.21 }), 192),
    "icon-512.png": png(icon(512, { radius: 0.21 }), 512),
    // Cropped to a circle or a squircle by the phone: the mark keeps to the middle.
    "icon-maskable-512.png": png(icon(512, { scale: 0.48 }), 512),
    // Square and opaque, for search engines' logo slots (Organization in index.html).
    "logo.png": png(icon(512), 512),
    // The JPEG is what pages name: the covers and grain come to near a
    // megabyte as a PNG, past what some apps will show in a preview. The
    // PNG stays for whatever still names it.
    "og-default.png": ogCard,
    "og-default.jpg": await sharp(ogCard)
        .jpeg({ quality: 86, mozjpeg: true })
        .toBuffer(),
};

for (const [name, data] of Object.entries(site)) {
    await writeFile(path.join(publicDir, name), data);
    console.log(`wrote public/${name} (${Math.round(data.length / 1024)} KB)`);
}
