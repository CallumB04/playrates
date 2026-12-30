// Builds a numbered before-and-after document from pictures.
//
//   node .claude/skills/ui-proposals/build.mjs <folder>
//
// <folder>/doc.mjs exports what to say (SKILL.md has its shape) and
// <folder>/shots/ holds the pictures snap.mjs took. The page lands in
// <folder>/doc/: index.html and img/.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const sharp = createRequire(new URL("../../../package.json", import.meta.url))(
  "sharp",
);
const folder = resolve(process.argv[2] ?? ".");
const { default: doc } = await import(pathToFileURL(`${folder}/doc.mjs`).href);
const [BEFORE, AFTER] = doc.labels ?? ["Now", "Proposed"];
await mkdir(`${folder}/doc/img`, { recursive: true });

const sizes = new Map();
/* `from` and `height` are CSS pixels down the page, so a crop reads the same
   whatever scale the picture was taken at. */
const picture = async (name, { from = 0, height, as = name } = {}) => {
  if (sizes.has(as)) return;
  const phone = /-m(-light)?$/.test(name);
  const source = sharp(`${folder}/shots/${name}.png`);
  const { width: w, height: h } = await source.metadata();
  const scale = w / (phone ? 375 : (doc.desktop ?? 1280));
  const top = from < 0 ? Math.max(0, h + from * scale) : from * scale;
  const tall = (height ?? (phone ? 950 : 1530)) * scale;
  const { width, height: out } = await source
    .extract({
      left: 0,
      top: Math.round(top),
      width: w,
      height: Math.round(Math.min(tall, h - top)),
    })
    .resize({ width: phone ? 640 : 1440, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(`${folder}/doc/img/${as}.webp`);
  sizes.set(as, [width, out]);
};

const shot = (name, alt) => {
  const [width, height] = sizes.get(name);
  const kind = /-m(-light)?$/.test(name) ? "m" : "d";
  return `<button class="shot ${kind}" data-src="img/${name}.webp" aria-label="${alt}, full size"><img src="img/${name}.webp" width="${width}" height="${height}" loading="lazy" alt="${alt}"></button>`;
};

/** One block of pictures: a before and after, or some set side by side. */
const pictures = async (block, title) => {
  const heading = block.title ? `<h3>${block.title}</h3>` : "";
  const text = block.text ? `<p class="lead">${block.text}</p>` : "";
  if (block.set) {
    const drawn = [];
    for (const { name, caption, ...crop } of block.set) {
      const as = crop.from ? `${name}-${crop.from}` : name;
      await picture(name, { ...crop, as });
      drawn.push(
        `<figure class="solo"><figcaption>${caption}</figcaption>${shot(name, caption).replaceAll(`/${name}.webp`, `/${as}.webp`)}</figure>`,
      );
    }
    const phones = block.set.filter(({ name }) => /-m(-light)?$/.test(name));
    // A desktop picture beside a phone one gets the room it needs.
    const layout =
      drawn.length === 2 && phones.length === 1
        ? "mix"
        : `${{ 1: "one", 2: "pair" }[drawn.length] ?? "row"} ${phones.length === drawn.length ? "m" : "d"}`;
    return `${heading}${text}<div class="${layout}">${drawn.join("")}</div>`;
  }
  let html = heading + text;
  for (const size of block.sizes ?? ["d", "m"]) {
    const sides = [];
    for (const [when, label] of [
      ["before", block.labels?.[0] ?? BEFORE],
      ["after", block.labels?.[1] ?? AFTER],
    ]) {
      const name = `${block.pair}-${when}-${size}${block.light ? "-light" : ""}`;
      const crop = block[size]?.[when] ?? block[size] ?? {};
      const as = block.as ? name.replace(block.pair, block.as) : name;
      await picture(name, { ...crop, as });
      sides.push(
        `<figure><figcaption>${label}</figcaption>${shot(as, `${title}, ${label.toLowerCase()}, ${size === "d" ? "desktop" : "phone"}`)}</figure>`,
      );
    }
    html += `<div class="pair ${size}">${sides.join("")}</div>`;
  }
  return html;
};

/** Moving pictures from capture.mjs, a desktop one beside its phone one. */
const clips = async ({ alt, names }) => {
  const drawn = [];
  for (const name of names) {
    const { width, height } = await sharp(
      `${folder}/clips/${name}.webp`,
    ).metadata();
    await copyFile(
      `${folder}/clips/${name}.webp`,
      `${folder}/doc/img/clip-${name}.webp`,
    );
    drawn.push(
      `<img src="img/clip-${name}.webp" width="${width}" height="${height}" loading="lazy" alt="${alt}, moving">`,
    );
  }
  return `<h3>How it moves</h3><div class="clips n${names.length}">${drawn.join("")}</div>`;
};

let body = "";
for (const [i, section] of doc.sections.entries()) {
  const say = [
    section.why && `<p>${section.why}</p>`,
    section.what &&
      `<ul>${section.what.map((line) => `<li>${line}</li>`).join("")}</ul>`,
    section.note && `<p class="note">${section.note}</p>`,
  ].filter(Boolean);
  const blocks = section.clips ? [await clips(section.clips)] : [];
  for (const block of section.pictures ?? []) {
    blocks.push(await pictures(block, section.title));
  }
  body += `<section id="${section.id}"><div class="wrap"><header><h2><span>${i + 1}</span>${section.title}</h2>${section.verdict ? `<p class="rec">${section.verdict}</p>` : ""}</header>${say.length ? `<div class="say">${say.join("")}</div>` : ""}${blocks.join("")}${(section.html ?? "").replaceAll("{{n}}", i + 1)}</div></section>`;
}
if (doc.hero) await picture(doc.hero);

const fill = {
  TITLE: doc.title,
  SEARCH: doc.search,
  LEAD: doc.lead.map((p) => `<p>${p}</p>`).join(""),
  HERO: doc.hero ? shot(doc.hero, doc.title) : "",
  NAV: doc.sections
    .map(
      ({ id, title }, i) =>
        `<li><a href="#${id}"><span>${i + 1}</span>${title}</a></li>`,
    )
    .join(""),
  NOTE: doc.note,
  BODY: body,
  BEFORE,
  AFTER,
};
const shell = await readFile(new URL("shell.html", import.meta.url), "utf8");
const html = shell.replace(/\{\{(\w+)\}\}/g, (_, key) => fill[key]);
await writeFile(`${folder}/doc/index.html`, html);
if (html.includes("—")) console.log("! There's an em dash in the words.");
console.log(`${folder}/doc/index.html, ${sizes.size} pictures`);
