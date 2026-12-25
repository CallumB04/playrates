// Before and after pictures for a phase, from its shots.json (SKILL.md has
// the shape).
//
//   node .claude/skills/phase-review/shoot.mjs <phase folder> <before|after> [--only=a,b]
//
// Writes <phase folder>/shots/<id>-<before|after>-<d|m>.png.
// BASE=http://localhost:5174 points it at another build of the app.
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const [folder, when, ...flags] = process.argv.slice(2);
if (!folder || !["before", "after"].includes(when)) {
  console.error("shoot.mjs <phase folder> <before|after> [--only=a,b]");
  process.exit(1);
}
const only = flags
  .find((f) => f.startsWith("--only="))
  ?.slice(7)
  .split(",");
const { BASE = "http://localhost:5173" } = process.env;
const out = resolve(folder, "shots");
await mkdir(out, { recursive: true });
const all = JSON.parse(await readFile(resolve(folder, "shots.json"), "utf8"));

const jobs = all
  .filter((shot) => (!only || only.includes(shot.id)) && shot[when] !== false)
  .map((shot) => ({ ...shot, ...(shot[when] ?? {}) }))
  .flatMap((shot) =>
    (shot.sizes ?? ["d", "m"]).map((size) => ({ ...shot, size, tries: 0 })),
  );
const browser = await chromium.launch();

const sessions = new Map();
const signIn = async (who) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  const form = page.locator("form");
  await form.getByPlaceholder("you@example.com").fill(`${who}@playrates.test`);
  await form.locator('input[type="password"]').fill("playrates-local");
  await form.getByRole("button", { name: "Log in" }).click();
  await page.waitForFunction(() =>
    Object.keys(localStorage).some((key) => key.startsWith("sb-")),
  );
  const state = await context.storageState();
  await context.close();
  return state;
};
const session = (who) => {
  if (who === "out") return undefined;
  if (!sessions.has(who)) sessions.set(who, signIn(who));
  return sessions.get(who);
};

const find = (page, target) => {
  const { role, name, text, label, css, nth = 0, exact = false } = target;
  const found = role
    ? page.getByRole(role, { name, exact })
    : text
      ? page.getByText(text, { exact })
      : label
        ? page.getByLabel(label, { exact })
        : page.locator(css);
  return found.nth(nth);
};

const step = async (page, action) => {
  const { value, wait, press } = action;
  if (wait) return page.waitForTimeout(wait);
  if (press) return page.keyboard.press(press);
  if (action.click) return find(page, action.click).click();
  if (action.hover) return find(page, action.hover).hover();
  if (action.fill) return find(page, action.fill).fill(value);
  if (action.scrollTo) {
    return find(page, action.scrollTo).evaluate((el) =>
      scrollTo(0, el.getBoundingClientRect().top + scrollY - 90),
    );
  }
  throw new Error(`No such step: ${JSON.stringify(action)}`);
};

const shoot = async (job) => {
  const { id, size, who = "tester", theme = "dark" } = job;
  const phone = size === "m";
  const file = `${id}-${when}-${size}`;
  const width = phone ? 375 : (job.width ?? 1280);
  const context = await browser.newContext({
    viewport: { width, height: phone ? 812 : 800 },
    deviceScaleFactor: phone ? 2 : 1.5,
    colorScheme: theme,
    serviceWorkers: "block",
    storageState: job.file ? undefined : await session(who),
  });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const problems = [];
  let limited = false;
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (res) => (limited ||= res.status() === 429));
  if (!job.file) {
    await context.addInitScript(
      (t) => localStorage.setItem("playrates-theme", t),
      theme,
    );
    if (!job.write) {
      // Looking changes nothing: visits and read marks aren't saved.
      await page.route(/\/api\/v1\//, (route) =>
        ["GET", "OPTIONS"].includes(route.request().method())
          ? route.fallback()
          : route.fulfill({
              status: 204,
              headers: { "access-control-allow-origin": "*" },
            }),
      );
    }
    for (const [path, body] of Object.entries(job.mock ?? {})) {
      await page.route(`**/api/v1${path}`, (route) =>
        route.fulfill({
          json: body,
          headers: { "access-control-allow-origin": "*" },
        }),
      );
    }
  }
  const settled = () =>
    page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
  try {
    if (job.file) {
      // Served as the app's own page, so the fonts it links to load.
      const body = await readFile(resolve(job.file), "utf8");
      await page.route(`${BASE}/__file`, (route) =>
        route.fulfill({ body, contentType: "text/html" }),
      );
    }
    await page.goto(BASE + (job.file ? "/__file" : job.path));
    await settled();
    if (!job.screen && !job.file) {
      // Down the page and back, so what loads near the screen has loaded.
      await page.evaluate(async () => {
        document.documentElement.style.scrollBehavior = "auto";
        const end = Math.min(document.body.scrollHeight, 9000);
        for (let y = 0; y < end; y += 600) {
          scrollTo(0, y);
          await new Promise((done) => setTimeout(done, 100));
        }
        scrollTo(0, 0);
      });
      await settled();
    }
    if (job.css) await page.addStyleTag({ content: job.css });
    for (const action of job.steps ?? []) await step(page, action);
    await settled();
    await page.waitForTimeout(700);
    if (limited && job.tries < 4) {
      await context.close();
      await new Promise((done) => setTimeout(done, 9000));
      jobs.push({ ...job, tries: job.tries + 1 });
      return;
    }
    const path = `${out}/${file}.png`;
    if (job.screen) {
      await page.screenshot({ path });
    } else {
      if (!job.file) {
        // A full-page picture draws the pinned header and tab bar mid-page.
        await page.evaluate(() => {
          for (const el of document.querySelectorAll("body *")) {
            const { position } = getComputedStyle(el);
            const box = el.getBoundingClientRect();
            if (position === "sticky") {
              el.style.position = "relative";
              el.style.top = "auto";
            } else if (
              position === "fixed" &&
              box.height > 0 &&
              box.height < 200
            ) {
              if (box.top > innerHeight / 2) el.style.display = "none";
              else el.style.position = "absolute";
            }
          }
          scrollTo(0, 0);
        });
        await page.waitForTimeout(400);
      }
      const tall = await page.evaluate(
        () => document.documentElement.scrollHeight,
      );
      let clip = {
        x: 0,
        y: 0,
        width,
        height: Math.min(tall, job.height ?? (phone ? 1900 : 1700)),
      };
      if (job.crop) {
        const pad = job.crop.pad ?? 24;
        const box = await find(page, job.crop).evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height };
        });
        const x = Math.max(0, box.x - pad);
        const y = Math.max(0, box.y - pad);
        clip = {
          x,
          y,
          width: Math.min(width - x, box.w + box.x - x + pad),
          height: Math.min(
            tall - y,
            job.height ?? Infinity,
            box.h + box.y - y + pad,
          ),
        };
      }
      await page.screenshot({ path, fullPage: true, clip });
    }
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    if (wide > 0) problems.push(`${wide}px too wide`);
    console.log(`${file}${problems.map((p) => `  ! ${p}`).join("")}`);
  } catch (error) {
    await page.screenshot({ path: `${out}/FAILED-${file}.png` });
    console.log(`${file}  FAILED ${error.message.split("\n")[0]}`);
    process.exitCode = 1;
  }
  await context.close();
};

// Three at a time: more trips the local API's rate limit.
await Promise.all(
  [1, 2, 3].map(async () => {
    for (let job; (job = jobs.shift());) await shoot(job);
  }),
);
await browser.close();
