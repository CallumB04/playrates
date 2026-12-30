// Pictures and clips of mock-ups, without Docker or an API running. It serves
// a worktree's frontend itself, signs in a made-up member, answers their data
// from stubs.mjs and reads only the public catalogue from the live site.
//
//   node .claude/skills/ui-proposals/capture.mjs <worktree> <folder> [names…]
//
// <folder>/jobs.mjs exports what to take:
//   { name, path }           shots/<name>-after-{d,m}[-light].png
//   { …, sizes, themes }     only ["m"], only ["dark"]
//   { …, when: "before" }    today's page, for the other half of a pair
//   { …, full: 1500 }        that many pixels of a page that scrolls
//   { …, act: async (page, phone) => {} }   tap something first
//   { …, film: 3.8 }         clips/<name>-{d,m}.webp, that many seconds long
// Anything else on a job reaches stubs.mjs. <folder>/stubs.mjs is used instead
// of the one beside this file when there is one.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const [tree, out, ...only] = process.argv.slice(2);
if (!tree || !out) {
  console.log("capture.mjs <worktree> <folder> [names…]");
  process.exit(1);
}
const root = `${resolve(tree)}/frontend`;
const folder = resolve(out);
const port = Number(process.env.MOCK_PORT ?? 5174);
const origin = `http://localhost:${port}`;
const load = (file) => import(pathToFileURL(file).href);
const { default: jobs } = await load(`${folder}/jobs.mjs`);
const { stubs } = await load(
  existsSync(`${folder}/stubs.mjs`)
    ? `${folder}/stubs.mjs`
    : new URL("stubs.mjs", import.meta.url).pathname,
);
for (const dir of ["shots", "clips", "cache"]) {
  await mkdir(`${folder}/${dir}`, { recursive: true });
}

const vite = createRequire(import.meta.url).resolve("vite");
const { createServer } = await load(vite);
// Addresses nothing listens on: every request to them is answered here.
Object.assign(process.env, {
  VITE_API_BASE_URL: "http://localhost:3000",
  VITE_SUPABASE_URL: "http://127.0.0.1:55321",
  VITE_SUPABASE_ANON_KEY: "local",
  VITE_LOCAL_DATA: "true",
  VITE_TURNSTILE_SITE_KEY: "",
});
process.chdir(root);
const server = await createServer({
  root,
  configFile: `${root}/vite.config.ts`,
  cacheDir: `${folder}/cache/vite-${port}`,
  server: { port, strictPort: true, fs: { strict: false }, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch();

const id = "11111111-1111-1111-1111-111111111111";
const part = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const user = {
  id,
  aud: "authenticated",
  role: "authenticated",
  email: "new@example.test",
  app_metadata: {},
  user_metadata: {},
  created_at: "2026-12-28T09:00:00Z",
};
const session = {
  access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: id, exp: 4e9, role: "authenticated", session_id: "x" })}.sig`,
  token_type: "bearer",
  expires_in: 1e6,
  expires_at: 4e9,
  refresh_token: "r",
  user,
};
const headers = {
  "access-control-allow-origin": origin,
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "*,authorization,content-type",
  "access-control-allow-methods": "*",
};

const missed = new Set();
// Kept on disk, so a second run asks the live site for nothing.
const live = async (path) => {
  const file = `${folder}/cache/${createHash("md5").update(path).digest("hex")}.json`;
  if (existsSync(file)) return JSON.parse(await readFile(file, "utf8"));
  const res = await fetch(`https://playrates.app/api/v1${path}`);
  const body = await res.json().catch(() => ({}));
  if (res.ok) await writeFile(file, JSON.stringify(body));
  else missed.add(`${res.status} ${path}`);
  return body;
};

/* Played by hand, one frame at a time, so a clip never drops any. */
const film = async (page, job, size) => {
  const frames = `${folder}/cache/${job.name}-${size}`;
  await mkdir(frames, { recursive: true });
  await page.evaluate(() =>
    document.getAnimations().forEach((animation) => animation.pause()),
  );
  for (let i = 0; i < job.film * 25; i++) {
    await page.evaluate(
      (at) =>
        document.getAnimations().forEach((animation) => {
          animation.currentTime = at;
        }),
      i * 40,
    );
    await page.screenshot({
      path: `${frames}/${String(i).padStart(3, "0")}.jpg`,
      type: "jpeg",
      quality: 92,
    });
  }
  execFileSync("ffmpeg", [
    ...["-loglevel", "error", "-y", "-framerate", "25"],
    ...["-i", `${frames}/%03d.jpg`, "-c:v", "libwebp_anim"],
    ...["-quality", "72", "-compression_level", "3", "-loop", "0"],
    ...["-vf", "tpad=stop_mode=clone:stop_duration=1.2"],
    `${folder}/clips/${job.name}-${size}.webp`,
  ]);
  await rm(frames, { recursive: true });
};

const take = async (job, size, theme) => {
  const phone = size === "m";
  const context = await browser.newContext({
    viewport: phone
      ? { width: 375, height: 812 }
      : { width: 1280, height: 800 },
    deviceScaleFactor: job.film ? (phone ? 1.5 : 1) : phone ? 2 : 1.5,
    colorScheme: theme,
    serviceWorkers: "block",
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: job.film ? "no-preference" : "reduce",
  });
  await context.addInitScript(
    ([mode, auth]) => {
      localStorage.setItem("playrates-theme", mode);
      localStorage.setItem("sb-127-auth-token", auth);
    },
    [theme, JSON.stringify(session)],
  );
  const page = await context.newPage();
  const wrong = [];
  page.on("pageerror", (error) => wrong.push(error.message.slice(0, 200)));
  await page.route(/127\.0\.0\.1:55321/, (route) =>
    route.fulfill({
      json: /\/user/.test(route.request().url()) ? user : session,
      headers,
    }),
  );
  await page.route(/localhost:3000\/api\/v1/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    // Nothing that writes ever leaves the page.
    if (request.method() !== "GET") {
      return route.fulfill({ json: { ok: true }, headers });
    }
    const answer = stubs(path, url.searchParams, job);
    return route.fulfill({
      json: answer === undefined ? await live(path + url.search) : answer,
      headers,
    });
  });
  const settle = async (ms) => {
    await page
      .waitForLoadState("networkidle", { timeout: 12000 })
      .catch(() => {});
    await page.waitForTimeout(ms);
  };
  await page.goto(origin + job.path);
  await settle(700);
  if (job.act) {
    await job.act(page, phone);
    await settle(400);
  }
  if (job.film) {
    await film(page, job, size);
    console.log(job.name, size, "clip", wrong.join(" | "));
    return context.close();
  }
  const [wide, broken] = await page.evaluate(() => [
    document.documentElement.scrollWidth - innerWidth,
    [...document.images].filter((i) => i.complete && i.src && !i.naturalWidth)
      .length,
  ]);
  if (wide > 0) wrong.push(`${wide}px too wide`);
  if (broken) wrong.push(`${broken} broken pictures`);
  const name = `${job.name}-${job.when ?? "after"}-${size}${theme === "light" ? "-light" : ""}`;
  await page.screenshot({
    path: `${folder}/shots/${name}.png`,
    ...(job.full && {
      fullPage: true,
      clip: { x: 0, y: 0, width: phone ? 375 : 1280, height: job.full },
    }),
  });
  console.log(name, wrong.map((what) => `! ${what}`).join(" "));
  await context.close();
};

const queue = jobs
  .filter(({ name }) => !only.length || only.includes(name))
  .flatMap((job) =>
    (job.sizes ?? ["d", "m"]).flatMap((size) =>
      (job.film ? ["dark"] : (job.themes ?? ["dark", "light"])).map((theme) => [
        job,
        size,
        theme,
      ]),
    ),
  );
await Promise.all(
  [1, 2, 3].map(async () => {
    for (let next; (next = queue.shift());) {
      await take(...next).catch((error) =>
        console.log("! failed", next[0].name, error.message.slice(0, 300)),
      );
    }
  }),
);
if (missed.size) console.log(`! no answer for:\n${[...missed].join("\n")}`);
await browser.close();
await server.close();
process.exit(0);
