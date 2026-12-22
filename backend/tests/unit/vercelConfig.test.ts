import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FONT_FILES } from "../../src/modules/share/draw.js";

const vercel = JSON.parse(
  readFileSync(new URL("../../../vercel.json", import.meta.url), "utf8"),
) as {
  crons: { path: string }[];
  rewrites: { source: string; destination: string }[];
  functions: Record<string, { includeFiles?: string }>;
};

const cronRoutes = readFileSync(
  new URL("../../src/modules/games/cron.routes.ts", import.meta.url),
  "utf8",
);

describe("vercel.json", () => {
  it("sends each cron to the cron function, naming a job the API has", () => {
    expect(vercel.functions["api/cron.ts"]).toBeDefined();
    for (const { path } of vercel.crons) {
      const match = /^\/api\/cron\?job=([a-z-]+)$/.exec(path);
      expect(match, path).not.toBeNull();
      expect(cronRoutes).toContain(`router.get("/${match![1]}"`);
    }
  });

  it("keeps the cron function out of the rewrite every other /api path takes", () => {
    const rule = vercel.rewrites.find((r) => r.destination === "/api")!;
    // Vercel's patterns are path-to-regexp; this one is a plain regex group.
    const pattern = new RegExp(`^${rule.source}$`);
    expect(pattern.test("/api/cron")).toBe(false);
    expect(pattern.test("/api/v1/games")).toBe(true);
    expect(pattern.test("/api/v1/cron/trending")).toBe(true);
  });

  it("sends every page through the API, which knows its head and its 404", () => {
    // Files on disk (the app's scripts, index.html for /) are served
    // before any rewrite; everything else that isn't the API is a page.
    const pages = vercel.rewrites.at(-1)!;
    expect(pages.destination).toBe("/api");
    const pattern = new RegExp(`^${pages.source}$`);
    expect(pattern.test("/library")).toBe(true);
    expect(pattern.test("/no-such-page")).toBe(true);
    expect(pattern.test("/api/v1/games")).toBe(false);
  });

  /* Read by path as the picture is drawn, so nothing else tells Vercel to
     ship them: one left out breaks every picture in production alone. */
  it("ships every font the shared pictures are set in", () => {
    const patterns = vercel.functions["api/index.ts"]!.includeFiles!.slice(
      1,
      -1,
    )
      .split(",")
      .map(
        (p) => new RegExp(`^${p.replace(/\./g, "\\.").replace("*", "[^/]*")}$`),
      );
    for (const { file } of FONT_FILES) {
      const path = `node_modules/${file}`;
      expect(
        patterns.some((p) => p.test(path)),
        path,
      ).toBe(true);
    }
  });
});
