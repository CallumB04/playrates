// Opens a review's page at desktop and phone width: reports sideways
// overflow, missing pictures and errors, and saves a picture of each.
//
//   node .claude/skills/phase-review/check.mjs .reviews/<review>
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(process.argv[2] ?? ".");
const browser = await chromium.launch();
await Promise.all(
  [
    ["desktop", 1440],
    ["phone", 390],
  ].map(async ([name, width]) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.on("pageerror", (error) => console.log("!", error.message));
    await page.goto(`file://${root}/page/index.html`);
    // Pictures load as their section nears the screen.
    await page.evaluate(async () => {
      for (const section of document.querySelectorAll("section")) {
        section.scrollIntoView({ behavior: "instant" });
        await new Promise((done) => setTimeout(done, 250));
      }
      scrollTo(0, 0);
    });
    await page
      .waitForFunction(
        () =>
          [...document.querySelectorAll(".shot img")].every(
            (img) => img.naturalWidth,
          ),
        null,
        { timeout: 15_000 },
      )
      .catch(() => {});
    const [wide, missing] = await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      [...document.querySelectorAll(".shot img")].filter(
        (img) => !img.naturalWidth,
      ).length,
    ]);
    await page.screenshot({
      path: `${root}/check-${name}.png`,
      fullPage: true,
    });
    console.log(
      name,
      wide > 0 ? `! ${wide}px too wide` : "fits",
      `${missing} pictures missing`,
    );
  }),
);
await browser.close();
