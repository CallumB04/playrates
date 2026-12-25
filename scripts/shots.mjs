// Pictures of any page at desktop and phone width, in both themes, to look
// at before calling a UI change done. Run with the stack up (npm run
// dev:local, or the -keep variant):
//
//   npm run shots -- /community /game/258576   # signed in as tester
//   npm run shots -- --signed-out /            # as a visitor, who only has dark
//   npm run shots -- --base=http://localhost:5174 /shop
//
// They land in shots/, which git ignores. It also reports sideways overflow,
// which `html` hides from a picture, and uncaught errors.
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const signedOut = args.includes("--signed-out");
const base =
  args.find((arg) => arg.startsWith("--base="))?.slice(7) ??
  "http://localhost:5173";
const paths = args.filter((arg) => !arg.startsWith("--"));
if (paths.length === 0) {
  console.error("Which pages? For example: npm run shots -- /community");
  process.exit(1);
}

const SIZES = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 375, height: 812 },
};
const outDir = new URL("../shots/", import.meta.url).pathname;
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
let failed = false;

// Another project's app on the same port would pass for ours otherwise.
const open = async (page, path) => {
  await page.goto(base + path);
  if (!(await page.title()).includes("PlayRates")) {
    throw new Error(`${base} isn't PlayRates`);
  }
};

const signIn = async () => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await open(page, "/login");
  const form = page.locator("form");
  await form.getByPlaceholder("you@example.com").fill("tester@playrates.test");
  await form.locator('input[type="password"]').fill("playrates-local");
  await form.getByRole("button", { name: "Log in" }).click();
  await page.waitForFunction(() =>
    Object.keys(localStorage).some((key) => key.startsWith("sb-")),
  );
  const state = await context.storageState();
  await context.close();
  return state;
};

const shoot = async (storageState, theme, size) => {
  const context = await browser.newContext({
    viewport: SIZES[size],
    storageState,
    serviceWorkers: "block",
  });
  await context.addInitScript(
    (value) => localStorage.setItem("playrates-theme", value),
    theme,
  );
  for (const path of paths) {
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", (error) => problems.push(error.message));
    await open(page, path);
    // Some pages keep a request open, so it's a wait with an end.
    await page
      .waitForLoadState("networkidle", { timeout: 6000 })
      .catch(() => {});
    await page.waitForTimeout(500);
    const wide = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    if (wide > 0) problems.push(`${wide}px too wide`);
    const name = path.replace(/^\/|\/$/g, "").replace(/[^\w-]+/g, "-");
    const file = `${name || "home"}-${size}-${theme}.png`;
    await page.screenshot({ path: outDir + file });
    console.log(`shots/${file}${problems.map((p) => `  ! ${p}`).join("")}`);
    if (problems.length > 0) failed = true;
    await page.close();
  }
  await context.close();
};

try {
  const state = signedOut ? undefined : await signIn();
  const themes = signedOut ? ["dark"] : ["dark", "light"];
  await Promise.all(
    themes.flatMap((theme) =>
      Object.keys(SIZES).map((size) => shoot(state, theme, size)),
    ),
  );
} catch (error) {
  console.error(error.message.split("\n")[0]);
  failed = true;
}
await browser.close();
if (failed) process.exit(1);
