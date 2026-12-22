/**
 * Draws every picture the site hands to other apps: the favicon, the
 * home-screen icons, the link-preview card, and the avatars and banners
 * uploaded by hand to TikTok, Discord and the rest. The logo itself lives in
 * shared/src/brand.ts. Run it (with shared built) after changing the logo,
 * the motto or the palette, and commit what it writes to public/ and
 * marketing/brand/.
 *
 *   npm run brand-assets -w frontend
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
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
const brandDir = path.join(here, "../../marketing/brand");

// The site's own values (src/styles/theme.css). A picture can't read tokens.
const INK = "#0f0e12";
const IRIS = "#6a44f0";
// The rings behind a banner's words: the brand purple, a step down.
const IRIS_SHADE = "#5a35dc";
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

/** The wordmark alone on nothing, for a page or a slide of someone else's. */
const lockup = (ground) => {
    const height = 176;
    const width = (height * LOGO_WORDMARK.width) / LOGO_WORDMARK.height;
    const inner = img(logoSvg("wordmark", ground), width, height);
    return svgOf(
        el(
            "div",
            {
                width: 1100,
                height: 200,
                alignItems: "center",
                justifyContent: "center",
            },
            [inner]
        ),
        1100,
        200
    );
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

const ADDRESS = "playrates.app";

/** A line of the address under a wordmark, its foot at `baseline`. */
const address = (size, baseline, style) =>
    el(
        "div",
        {
            position: "absolute",
            // Readex Pro's ascent in a line as tall as its type.
            top: baseline - size * 0.875,
            fontFamily: "Readex Pro",
            fontWeight: 400,
            fontSize: size,
            lineHeight: 1,
            color: "#ffffff",
            ...style,
        },
        ADDRESS
    );

const banner = async (width, height, art, words) =>
    png(
        await svgOf(
            el(
                "div",
                { width, height, position: "relative", backgroundColor: IRIS },
                [
                    img(svgDoc(width, height, art), width, height, {
                        position: "absolute",
                        left: 0,
                        top: 0,
                    }),
                    ...words,
                ]
            ),
            width,
            height
        ),
        width
    );

const wordmarkWidth = (height) =>
    (LOGO_WORDMARK.width * height) / LOGO_MARK.height;
// How far down the wordmark's picture its letters stand, for a ring 1 tall.
const WORDMARK_FOOT = (238 + 9) / LOGO_MARK.height;

/**
 * A profile banner: the wordmark and the address in the middle, where every
 * app's crop keeps them, between two great rings running off the edges.
 * `size` is the ring's height in the wordmark, `foot` where it stands and
 * `clear` the space kept beside it.
 */
const centred = (width, height, size, type, foot, clear = size * 0.48) => {
    const name = wordmarkWidth(size);
    const room = width / 2 - name / 2 - clear;
    const big = Math.min(height * 2.3, room * 1.55);
    const small = big * 0.62;
    const top =
        width / height > 5
            ? height * 0.5 - big * 0.41
            : Math.max(height * 0.1, height / 2 - big * 0.42);
    return banner(
        width,
        height,
        ring(width - ringWidth(big) * 0.8, top, big, IRIS_SHADE, GOLD) +
            ring(
                ringWidth(small) * -0.62,
                height * 0.18,
                small,
                IRIS_SHADE,
                null
            ),
        [
            wordmark(size, "purple", {
                position: "absolute",
                left: (width - name) / 2,
                top: foot - size * WORDMARK_FOOT,
            }),
            address(type, foot + size * 0.55 + type, {
                left: 0,
                width,
                justifyContent: "center",
            }),
        ]
    );
};

/** Discord's: the words to the left, the mark large on the right. */
const discordBanner = () => {
    const [width, height] = [960, 540];
    const big = height * 1.02;
    const size = 61;
    const left = width * 0.07;
    const foot = height * 0.52;
    return banner(
        width,
        height,
        ring(
            width - ringWidth(big) * 0.97,
            height * 0.14,
            big,
            "#ffffff",
            GOLD
        ),
        [
            wordmark(size, "purple", {
                position: "absolute",
                left,
                top: foot - size * WORDMARK_FOOT,
            }),
            address(28, foot + size * 0.58 + 28, { left: left + 4 }),
        ]
    );
};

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

// Not served by the site; uploaded by hand. Every size is the platform's own.
const kit = {
    // TikTok, Discord, Instagram, YouTube and X all crop it to a circle.
    "avatar.png": png(icon(1080, { scale: 0.54 }), 1080),
    "logo.svg": Buffer.from(icon(1080)),
    "logo-rounded.png": png(icon(1024, { radius: 0.23 }), 1024),
    "lockup-on-dark.png": png(await lockup("dark"), 2200),
    "lockup-on-light.png": png(await lockup("light"), 2200),
    "discord-banner.png": await discordBanner(),
    "x-header.png": await centred(1500, 500, 95, 38, 232),
    // YouTube shows only the middle 1546x423 on every screen.
    "youtube-banner.png": await centred(2560, 1440, 120, 46, 707, 136),
    "portfolio-banner.png": await centred(2800, 400, 109, 40, 177),
};

await mkdir(brandDir, { recursive: true });
for (const [name, data] of Object.entries(kit)) {
    await writeFile(path.join(brandDir, name), data);
    console.log(
        `wrote marketing/brand/${name} (${Math.round(data.length / 1024)} KB)`
    );
}
