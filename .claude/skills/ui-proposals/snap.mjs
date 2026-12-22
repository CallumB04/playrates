// Whole-page pictures of the running local app, for a before-and-after
// document. `npm run shots` is for checking your own work; this one takes
// the full page, unpins what's sticky, and can swap in sample data.
//
//   node .claude/skills/ui-proposals/snap.mjs <folder> before lists=/user/callum/lists people=/people
//
// Writes <folder>/shots/<name>-<before|after>-<d|m>[-light].png. Settings,
// as environment variables:
//   WHO=freya72                 a seeded account, or "out" for a visitor
//   THEME=light                 dark otherwise
//   BASE=http://localhost:5174  another build of the app
//   WIDTH=1440                  a wider desktop
//   HOOK=./live-event.mjs       default-exports (page) => {}, to add routes
//                               that answer with sample data
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const [folder, when, ...specs] = process.argv.slice(2);
if (!["before", "after"].includes(when) || specs.length === 0) {
  console.error("snap.mjs <folder> <before|after> name=/path ...");
  process.exit(1);
}
const {
  WHO = "tester",
  THEME = "dark",
  BASE = "http://localhost:5173",
  WIDTH = "1280",
  HOOK,
} = process.env;
const out = resolve(folder, "shots");
await mkdir(out, { recursive: true });
const hook = HOOK && (await import(pathToFileURL(resolve(HOOK)).href)).default;
const browser = await chromium.launch();

const signIn = async () => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  const form = page.locator("form");
  await form.getByPlaceholder("you@example.com").fill(`${WHO}@playrates.test`);
  await form.locator('input[type="password"]').fill("playrates-local");
  await form.getByRole("button", { name: "Log in" }).click();
  await page.waitForFunction(() =>
    Object.keys(localStorage).some((key) => key.startsWith("sb-")),
  );
  const state = await context.storageState();
  await context.close();
  return state;
};
const storageState = WHO === "out" ? undefined : await signIn();

const jobs = specs.flatMap((spec) => {
  const [name, path] = spec.split(/=(.*)/s);
  return ["d", "m"].map((size) => ({ name, path, size, tries: 0 }));
});

const shoot = async (job) => {
  const { name, path, size } = job;
  const phone = size === "m";
  const context = await browser.newContext({
    viewport: phone
      ? { width: 375, height: 812 }
      : { width: Number(WIDTH), height: 800 },
    deviceScaleFactor: phone ? 2 : 1.5,
    colorScheme: THEME,
    serviceWorkers: "block",
    storageState,
  });
  await context.addInitScript(
    (theme) => localStorage.setItem("playrates-theme", theme),
    THEME,
  );
  const page = await context.newPage();
  const problems = [];
  let limited = false;
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (res) => (limited ||= res.status() === 429));
  // Looking changes nothing: visits and read marks aren't saved.
  await page.route(/\/api\/v1\//, (route) =>
    ["GET", "OPTIONS"].includes(route.request().method())
      ? route.fallback()
      : route.fulfill({
          status: 204,
          headers: { "access-control-allow-origin": "*" },
        }),
  );
  await hook?.(page);
  await page.goto(BASE + path);
  const settled = () =>
    page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await settled();
  // Down the page and back, so what loads near the screen has loaded.
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = "auto";
    for (let y = 0; y < Math.min(document.body.scrollHeight, 9000); y += 600) {
      scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 120));
    }
    scrollTo(0, 0);
  });
  await settled();
  if (limited && job.tries < 4) {
    await context.close();
    await new Promise((done) => setTimeout(done, 9000));
    jobs.push({ ...job, tries: job.tries + 1 });
    return;
  }
  // A full-page picture draws the pinned header and tab bar mid-page.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const { position } = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      if (position === "sticky") {
        el.style.position = "relative";
        el.style.top = "auto";
      } else if (position === "fixed" && box.height > 0 && box.height < 200) {
        if (box.top > innerHeight / 2) el.style.display = "none";
        else el.style.position = "absolute";
      }
    }
  });
  await page.waitForTimeout(600);
  const [tall, wide] = await page.evaluate(() => [
    document.documentElement.scrollHeight,
    document.documentElement.scrollWidth - innerWidth,
  ]);
  if (wide > 0) problems.push(`${wide}px too wide`);
  const file = `${name}-${when}-${size}${THEME === "light" ? "-light" : ""}`;
  await page.screenshot({
    path: `${out}/${file}.png`,
    fullPage: true,
    clip: {
      x: 0,
      y: 0,
      width: phone ? 375 : Number(WIDTH),
      height: Math.min(tall, 2600),
    },
  });
  console.log(`${file}, ${tall}px${problems.map((p) => `  ! ${p}`).join("")}`);
  await context.close();
};

// Three at a time: more trips the local API's rate limit.
await Promise.all(
  [1, 2, 3].map(async () => {
    for (let job; (job = jobs.shift());) await shoot(job);
  }),
);
await browser.close();
