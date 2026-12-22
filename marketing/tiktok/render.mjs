/**
 * Renders a TikTok post from a post file, in whichever of the formats in
 * formats/ the post names: 1080x1920 PNGs ready to upload as a photo post,
 * or, for a video format, an MP4 recorded frame by frame.
 *
 *   npm run tiktok -- marketing/tiktok/posts/hardest-bosses.json
 *   npm run tiktok -- <post> --html     # write the page only, no PNGs
 *
 * Game details and art come from the games table, read with backend/.env as
 * the backend's own scripts are (the table isn't open to the anon key), and
 * from IGDB's image CDN, so a post costs no RAWG requests.
 */
import {
  access,
  copyFile,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { WINDOW, inWindow } from "./history.mjs";
import { postingNotes } from "./posting.mjs";
import { FORMATS, formatOf, renderPost } from "./formats/index.mjs";
import { renderHandmade } from "./handmade.mjs";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");

const [postPath, ...flags] = process.argv.slice(2);
if (!postPath) {
  console.error("usage: npm run tiktok -- <post.json> [--html]");
  process.exit(1);
}
const htmlOnly = flags.includes("--html");

const post = JSON.parse(await readFile(path.resolve(postPath), "utf8"));
const name = path.basename(postPath, ".json");
const outDir = path.join(here, "out", name);
const imgDir = path.join(outDir, "img");

const readEnv = async (file) =>
  Object.fromEntries(
    (await readFile(file, "utf8"))
      .split("\n")
      .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
      .filter(Boolean)
      .map(([, key, value]) => [key, value.replace(/^["']|["']$/g, "")]),
  );

const env = await readEnv(path.join(root, "backend/.env"));
const supabaseUrl = env.SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

const fetchGames = async (slugs) => {
  const url = new URL("/rest/v1/games", supabaseUrl);
  url.searchParams.set(
    "select",
    "slug,title,release_date,critic_score,developers,box_art_url,cover_url,banner_url",
  );
  url.searchParams.set("slug", `in.(${slugs.join(",")})`);
  // The slug index is partial on igdb_id; without this the lookup scans the
  // whole table and can hit the statement timeout.
  url.searchParams.set("igdb_id", "not.is.null");
  const response = await fetch(url, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!response.ok)
    throw new Error(`games: ${response.status} ${await response.text()}`);
  const rows = await response.json();
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const missing = slugs.filter((slug) => !bySlug.has(slug));
  if (missing.length)
    throw new Error(`no game with slug: ${missing.join(", ")}`);
  return bySlug;
};

/** IGDB serves any size from the same id; the stored URLs are sized for the
 *  site, and a 1080px slide wants the larger one. */
const igdbSize = (url, size) => url?.replace(/\/t_[a-z0-9_]+\//, `/t_${size}/`);

/** A post can swap a game's art for "artwork" (the IGDB key art the site
 *  stores in cover_url), a bare IGDB image id, or any URL. */
const igdbImage = (value, row) =>
  value === undefined
    ? undefined
    : value === "artwork"
      ? row.cover_url
      : /^[a-z0-9]+$/.test(value)
        ? `https://images.igdb.com/igdb/image/upload/t_1080p/${value}.jpg`
        : value;

const exists = (file) =>
  access(file).then(
    () => true,
    () => false,
  );

/** Downloads once per post and points the page at the local copy, so a
 *  re-render while tweaking the copy doesn't hit the CDN again. */
const localImage = async (url) => {
  const { pathname } = new URL(url);
  const target = path.join(
    imgDir,
    `${path.basename(path.dirname(pathname))}-${path.basename(pathname)}`,
  );
  if (!(await exists(target))) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    await writeFile(target, Buffer.from(await response.arrayBuffer()));
  }
  return `img/${path.basename(target)}`;
};

// The mock library should only show a rating the site would accept: 0.5-10
// in steps of 0.5, as RatingSchema in shared/src/schemas/gameLog.ts.
if (post.tiktok.title.length > 90) {
  throw new Error("tiktok.title is over the 90 characters TikTok allows");
}
if (!inWindow(post.tiktok.time ?? "")) {
  throw new Error(
    `tiktok.time is ${post.tiktok.time}, not between ${WINDOW.join(" and ")}`,
  );
}

for (const { slug, rating } of post.cta?.library ?? []) {
  if (
    rating !== undefined &&
    !(rating >= 0.5 && rating <= 10 && Number.isInteger(rating * 2))
  ) {
    throw new Error(`${slug}: rating ${rating} isn't 0.5-10 in steps of 0.5`);
  }
}

// POSTS.md is the posting checklist, kept locally beside the posts. A post
// left off it is easy to forget to post.
const checklist = await readFile(path.join(here, "POSTS.md"), "utf8").catch(
  () => "",
);
if (!checklist.includes(`(posts/${name}.json)`)) {
  console.warn(`warning: ${name} isn't on the checklist in POSTS.md`);
}

if (formatOf(post) === "handmade") {
  const files = await renderHandmade({ post, name, here, outDir });
  console.log(
    `wrote ${files.length} slides to ${path.relative(root, outDir)}/slides`,
  );
  process.exit(0);
}

/** Every game a post names, wherever its format keeps them: anything with a
 *  `slug` is a game, and the fields beside it are overrides for that game. */
const slugsIn = (node) =>
  Array.isArray(node)
    ? node.flatMap(slugsIn)
    : node && typeof node === "object"
      ? [
          ...(typeof node.slug === "string" ? [node.slug] : []),
          ...Object.values(node).flatMap(slugsIn),
        ]
      : [];

const rows = await fetchGames([...new Set(slugsIn(post))]);

await mkdir(imgDir, { recursive: true });
await mkdir(path.join(outDir, "fonts"), { recursive: true });

const toGame = async (slug, extra = {}) => {
  const row = rows.get(slug);
  const cover =
    igdbImage(extra.cover, row) ??
    igdbSize(row.box_art_url ?? row.cover_url, "1080p");
  const banner =
    igdbImage(extra.banner, row) ?? row.banner_url ?? row.cover_url;
  if (!banner)
    throw new Error(`${slug} has no banner; set "banner" on it in the post`);
  return {
    slug,
    title: extra.title ?? row.title,
    // For a list row, where a long title would be cut off.
    short: extra.short ?? extra.title ?? row.title,
    releaseDate: row.release_date,
    // IGDB stands in the end of the year for a game with no date yet.
    date: extra.date ?? row.release_date,
    criticScore: row.critic_score,
    developer: extra.developer ?? row.developers?.[0],
    stat: extra.stat,
    blurb: extra.blurb ?? "",
    bannerPosition: extra.bannerPosition ?? "center",
    cover: await localImage(cover),
    banner: await localImage(igdbSize(banner, "1080p")),
  };
};

/** The post with each game entry given its `game`: the row, the art saved
 *  locally and the entry's overrides applied. */
const resolve = async (node) => {
  if (Array.isArray(node)) return Promise.all(node.map(resolve));
  if (!node || typeof node !== "object") return node;
  const entries = await Promise.all(
    Object.entries(node).map(async ([key, value]) => [
      key,
      await resolve(value),
    ]),
  );
  const resolved = Object.fromEntries(entries);
  if (typeof node.slug === "string")
    resolved.game = await toGame(node.slug, node);
  return resolved;
};

await copyFile(path.join(here, "slides.css"), path.join(outDir, "slides.css"));
await copyFile(path.join(here, "simple.css"), path.join(outDir, "simple.css"));
await copyFile(
  require.resolve("@fontsource-variable/tiktok-sans/files/tiktok-sans-latin-wght-normal.woff2"),
  path.join(outDir, "fonts/tiktok-sans.woff2"),
);
await copyFile(
  require.resolve("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2"),
  path.join(outDir, "fonts/geist.woff2"),
);
await copyFile(
  require.resolve("@fontsource-variable/readex-pro/files/readex-pro-latin-wght-normal.woff2"),
  path.join(outDir, "fonts/readex-pro.woff2"),
);
await copyFile(
  require.resolve("@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2"),
  path.join(outDir, "fonts/geist-mono.woff2"),
);

const html = renderPost(await resolve(post));
await writeFile(path.join(outDir, "index.html"), html);
await writeFile(
  path.join(outDir, "sheet.html"),
  html.replace("<body>", '<body class="sheet">'),
);
const isVideo = !!FORMATS[formatOf(post)].video;
await writeFile(
  path.join(outDir, "posting.md"),
  postingNotes(post, (html.match(/class="slide /g) ?? []).length, isVideo),
);
await writeFile(
  path.join(outDir, "description.txt"),
  `${post.tiktok.description}\n`,
);
console.log(`wrote ${path.relative(root, outDir)}/index.html`);
if (htmlOnly) process.exit(0);

const { chromium } = await import("playwright");
const { recordVideo } = await import("./record.mjs");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });

const settle = async (file) => {
  await page.goto(pathToFileURL(path.join(outDir, file)).href);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await window.fitted;
    await Promise.all(
      [...document.images].map((img) => img.decode().catch(() => {})),
    );
  });
};

await settle("index.html");

if (isVideo) {
  await recordVideo(page, outDir);
  await browser.close();
  process.exit(0);
}

/** What the contact sheet is too small to show: copy that runs out of the
 *  safe area or under the rail, a name cut to an ellipsis, a blurb that wraps
 *  to a third line. Each is fixed in the post, with shorter copy or an
 *  override. */
const problems = await page.evaluate(() =>
  [...document.querySelectorAll(".slide")].flatMap((slide) => {
    const name = slide.dataset.name;
    const box = slide.getBoundingClientRect();
    const style = getComputedStyle(slide);
    const bottom = box.bottom - parseFloat(style.paddingBottom);
    const right = box.right - parseFloat(style.paddingRight);
    const found = [];
    // Everything but the full-bleed art and washes has to be read.
    for (const el of slide.querySelectorAll(
      ":scope > :not(.bleed), :scope > :not(.bleed) > *, .rank",
    )) {
      const r = el.getBoundingClientRect();
      if (r.bottom > bottom + 1)
        found.push(`${name}: runs into the caption area`);
      if (r.right > right + 1)
        found.push(`${name}: runs under the right-hand rail`);
    }
    for (const el of slide.querySelectorAll(".dev, .row-title, .clip")) {
      if (el.scrollWidth > el.clientWidth)
        found.push(`${name}: "${el.textContent}" is cut off`);
    }
    for (const el of slide.querySelectorAll(".blurb, [data-max-lines]")) {
      const max = Number(el.dataset.maxLines ?? 2);
      const lines = Math.round(
        el.clientHeight / parseFloat(getComputedStyle(el).lineHeight),
      );
      if (lines > max) found.push(`${name}: blurb runs to ${lines} lines`);
    }
    return [...new Set(found)];
  }),
);
for (const problem of problems) console.warn(`warning: ${problem}`);
// A folder of nothing but the slides, so uploading is select-all. Cleared
// first, or a post that loses a slide would still upload the old one.
const slidesDir = path.join(outDir, "slides");
await rm(slidesDir, { recursive: true, force: true });
await mkdir(slidesDir);
const slides = await page.locator(".slide").all();
for (const [i, slide] of slides.entries()) {
  const file = `${String(i + 1).padStart(2, "0")}-${await slide.getAttribute("data-name")}.png`;
  await slide.screenshot({ path: path.join(slidesDir, file) });
  console.log(`wrote ${path.relative(root, slidesDir)}/${file}`);
}

await settle("sheet.html");
await page
  .locator("body")
  .screenshot({ path: path.join(outDir, "contact-sheet.png") });
console.log(`wrote ${path.relative(root, outDir)}/contact-sheet.png`);

await browser.close();
