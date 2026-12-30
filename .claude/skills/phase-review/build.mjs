// Builds a review's one page from every phase it has.
//
//   node .claude/skills/phase-review/build.mjs .reviews/<review>
//
// Reads review.json ({ "name", "slug" }) and each phase-<n>/phase.json with
// its shots/. Writes page/index.html and page/img/.
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const sharp = createRequire(new URL("../../../package.json", import.meta.url))(
  "sharp",
);
const root = resolve(process.argv[2] ?? ".");
const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const review = await json(`${root}/review.json`);
const page = `${root}/page`;
await rm(`${page}/img`, { recursive: true, force: true });
await mkdir(`${page}/img`, { recursive: true });

const errors = [];
const LIMITS = { tab: 22, title: 70, line: 240, said: 260 };
const RESERVED = new Set(["top", "words", "questions", "todo", "untested"]);

const picture = async (n, id, when, size) => {
  const source = `${root}/phase-${n}/shots/${id}-${when}-${size}.png`;
  const src = `img/p${n}-${id}-${when}-${size}.webp`;
  // Something that moves is a clip, taken as it is.
  const clip = source.replace(/png$/, "webp");
  if (existsSync(clip)) {
    const { width, pageHeight, height } = await sharp(clip).metadata();
    return { src, w: width, h: pageHeight ?? height, data: await readFile(clip) };
  }
  if (!existsSync(source)) return null;
  const { data, info } = await sharp(source)
    .resize({ width: size === "m" ? 640 : 1440, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });
  return { src, w: info.width, h: info.height, data };
};

const folders = (await readdir(root))
  .filter((name) => /^phase-\d+$/.test(name))
  .sort((a, b) => a.slice(6) - b.slice(6));
const phases = [];
for (const folder of folders) {
  if (!existsSync(`${root}/${folder}/phase.json`)) continue;
  const phase = await json(`${root}/${folder}/phase.json`);
  const ids = new Set(RESERVED);
  for (const [i, item] of phase.items.entries()) {
    const at = `${phase.n}.${i + 1}`;
    if (ids.has(item.id)) errors.push(`${at}: the id ${item.id} is taken`);
    ids.add(item.id);
    for (const [key, max] of Object.entries(LIMITS)) {
      if ((item[key]?.length ?? 0) > max)
        errors.push(
          `${at}: ${key} is ${item[key].length} long, ${max} at most`,
        );
    }
    item.shots = await Promise.all(
      (item.shots ?? []).map(async (shot) => {
        const size = shot.size ?? "d";
        const [before, after] = await Promise.all(
          ["before", "after"].map((when) =>
            picture(phase.n, shot.id, when, size),
          ),
        );
        if (!before && !after)
          errors.push(`${at}: no picture of ${shot.id} at ${size}`);
        return { label: shot.label, sides: shot.sides, size, before, after };
      }),
    );
    // One file of pictures for each section: an artifact holds 512 files at
    // most, and a picture each ran out in the fifth phase.
    const pack = {};
    for (const side of item.shots.flatMap((s) => [s.before, s.after])) {
      if (!side) continue;
      pack[side.src] = `data:image/webp;base64,${side.data.toString("base64")}`;
      delete side.data;
    }
    if (item.shots.length > 0) {
      item.pack = `img/p${phase.n}-${item.id}.js`;
      await writeFile(
        `${page}/${item.pack}`,
        `pictures(${JSON.stringify(pack)});\n`,
      );
    }
  }
  phases.push(phase);
}

const data = JSON.stringify({ name: review.name, phases });
if (data.includes("—")) errors.push("There's an em dash in the words");
if (errors.length > 0) {
  console.error(`Not built:\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
const shell = await readFile(new URL("page.html", import.meta.url), "utf8");
await writeFile(
  `${page}/index.html`,
  shell
    .replaceAll("__TITLE__", () => review.name)
    .replace("__DATA__", () => data.replaceAll("<", "\\u003c")),
);
console.log(`${page}/index.html, ${phases.length} phases`);
