// Opens the built document at desktop and phone width: reports sideways
// overflow, missing pictures and errors, and saves a picture of each.
//
//   node .claude/skills/ui-proposals/check.mjs <folder>
import { resolve } from "node:path";
import { chromium } from "playwright";

const folder = resolve(process.argv[2] ?? ".");
const browser = await chromium.launch();
for (const [name, width] of [
  ["desktop", 1280],
  ["phone", 390],
]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.on("pageerror", (error) => console.log("!", error.message));
  await page.goto(`file://${folder}/doc/index.html`);
  await page.evaluate(() =>
    document.querySelectorAll("img").forEach((img) => (img.loading = "eager")),
  );
  await page.waitForTimeout(1500);
  const [wide, missing] = await page.evaluate(() => [
    document.documentElement.scrollWidth - innerWidth,
    [...document.images].filter((img) => img.src && !img.naturalWidth).length,
  ]);
  await page.screenshot({
    path: `${folder}/check-${name}.png`,
    fullPage: true,
  });
  console.log(
    name,
    wide > 0 ? `! ${wide}px too wide` : "fits",
    `${missing} pictures missing`,
  );
}
await browser.close();
