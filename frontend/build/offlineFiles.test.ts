import type { Rolldown } from "vite";
import { describe, expect, it } from "vitest";
import { offlineFiles } from "./offlineFiles";

const chunk = (
    fileName: string,
    module: string | null,
    rest: Partial<Rolldown.OutputChunk> & {
        css?: string[];
        assets?: string[];
    } = {}
) => ({
    type: "chunk",
    fileName: `assets/${fileName}`,
    facadeModuleId: module,
    isEntry: false,
    imports: [],
    dynamicImports: [],
    viteMetadata: {
        importedCss: new Set(rest.css),
        importedAssets: new Set(rest.assets),
    },
    ...rest,
});

const bundleOf = (...files: { fileName: string }[]) =>
    Object.fromEntries(
        files.map((f) => [f.fileName, f])
    ) as unknown as Rolldown.OutputBundle;

describe("what's kept for offline", () => {
    it("leaves out the admin's pages and other alphabets, and nothing else", () => {
        const bundle = bundleOf(
            chunk("index.js", null, {
                isEntry: true,
                dynamicImports: ["assets/AdminGate.js", "assets/Shop.js"],
            }),
            chunk("AdminGate.js", "/app/src/pages/admin/AdminGate.tsx", {
                imports: ["assets/shared.js"],
                dynamicImports: ["assets/AdminApp.js"],
                assets: ["assets/chart.svg", "assets/logo.svg"],
            }),
            chunk("AdminApp.js", null),
            chunk("Shop.js", null, {
                imports: ["assets/shared.js"],
                assets: ["assets/logo.svg"],
            }),
            chunk("shared.js", null),
            ...[
                "chart.svg",
                "logo.svg",
                "shared.js.map",
                "geist-latin-wght-normal-a.woff2",
                "geist-latin-ext-wght-normal-b.woff2",
                "geist-cyrillic-ext-wght-normal-c.woff2",
                "geist-mono-symbols2-wght-normal-d.woff2",
                "readex-pro-arabic-wght-normal-e.woff2",
                "vt323-latin-400-normal-f.woff",
            ].map((name) => ({ type: "asset", fileName: `assets/${name}` })),
            { fileName: "index.html" }
        );
        expect(offlineFiles(bundle)).toEqual(
            [
                "Shop.js",
                "geist-latin-ext-wght-normal-b.woff2",
                "geist-latin-wght-normal-a.woff2",
                "geist-mono-symbols2-wght-normal-d.woff2",
                "index.js",
                "logo.svg",
                "shared.js",
            ].map((name) => `/assets/${name}`)
        );
    });
});
