import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { LOGO_MARK, LOGO_WORDMARK } from "@playrates/shared";

/* One id per build. The commit on Vercel; the clock anywhere else, which is
   only ever a local build that nothing is comparing against. */
const BUILD_ID = process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now());

/** Publishes the id beside the app, so an open tab can ask whether the site
 *  has moved on without it. */
const versionFile = (): Plugin => ({
    name: "playrates-version-file",
    apply: "build",
    generateBundle() {
        this.emitFile({
            type: "asset",
            fileName: "version.json",
            source: JSON.stringify({ id: BUILD_ID }),
        });
    },
});

/** Lists every file the build made, for the service worker: it keeps them,
 *  so the app opens offline, any page of it, not only those visited. Its
 *  names change with their contents, so a deploy is a new list, not a
 *  stale copy. Source maps aside, which nobody's phone needs. */
const assetManifest = (): Plugin => ({
    name: "playrates-asset-manifest",
    apply: "build",
    generateBundle(_options, bundle) {
        const files = Object.keys(bundle)
            .filter(
                // .woff is for browsers too old to have a service worker.
                (file) =>
                    file.startsWith("assets/") && !/\.(map|woff)$/.test(file)
            )
            .sort()
            .map((file) => `/${file}`);
        this.emitFile({
            type: "asset",
            fileName: "asset-manifest.json",
            source: JSON.stringify({ id: BUILD_ID, files }),
        });
    },
});

/** Preloads the body and heading fonts, which the stylesheet would otherwise
 *  only ask for once it has loaded and been read. Latin only: it's the subset
 *  nearly every page draws with. */
const preloadFonts = (): Plugin => ({
    name: "playrates-preload-fonts",
    apply: "build",
    transformIndexHtml(_html, ctx) {
        return Object.keys(ctx.bundle ?? {})
            .filter((file) =>
                /\/(geist|readex-pro)-latin-wght-normal-[^/]+\.woff2$/.test(
                    file
                )
            )
            .map((font) => ({
                tag: "link",
                attrs: {
                    rel: "preload",
                    as: "font",
                    type: "font/woff2",
                    href: `/${font}`,
                    crossorigin: "",
                },
                injectTo: "head" as const,
            }));
    },
});

/** Puts the logo in the page, for ui/Wordmark to point at: there before any
 *  script, and drawn from the one copy in shared. */
const logoSymbols = (): Plugin => ({
    name: "playrates-logo-symbols",
    transformIndexHtml: () => [
        {
            tag: "svg",
            attrs: {
                width: "0",
                height: "0",
                "aria-hidden": "true",
                class: "absolute",
            },
            children: [
                {
                    tag: "g",
                    attrs: { id: "logo-mark" },
                    children: [
                        {
                            tag: "path",
                            attrs: {
                                d: LOGO_MARK.ring,
                                fill: "var(--logo-ring)",
                            },
                        },
                        {
                            tag: "circle",
                            attrs: {
                                cx: `${LOGO_MARK.dot.x}`,
                                cy: `${LOGO_MARK.dot.y}`,
                                r: `${LOGO_MARK.dot.r}`,
                                fill: "var(--logo-dot)",
                            },
                        },
                    ],
                },
                // As strokes, for where it draws itself (.logo-loading and
                // .logo-draw-once in styles/theme.css).
                {
                    tag: "g",
                    attrs: { id: "logo-draw" },
                    children: [
                        {
                            tag: "path",
                            attrs: {
                                class: "logo-draw-ring",
                                d: "M49 262V122A73 73 0 1 1 122 195",
                            },
                        },
                        {
                            tag: "circle",
                            attrs: {
                                class: "logo-draw-dot",
                                cx: "122",
                                cy: "122",
                                r: "25",
                            },
                        },
                    ],
                },
                {
                    tag: "path",
                    attrs: { id: "logo-letters", d: LOGO_WORDMARK.letters },
                },
            ],
            injectTo: "body-prepend",
        },
    ],
});

export default defineConfig({
    base: "/",
    plugins: [
        react(),
        tailwindcss(),
        versionFile(),
        preloadFonts(),
        logoSymbols(),
        assetManifest(),
    ],
    define: {
        __BUILD_ID__: JSON.stringify(BUILD_ID),
    },
    build: {
        rolldownOptions: {
            output: {
                /* React and the router change least, so they get a chunk of
                   their own that stays cached across deploys. Everything
                   else splits as it falls: gathering what pages share into
                   bigger chunks made the first load heavier, as the entry
                   then pulled in code only other pages use. */
                codeSplitting: {
                    groups: [
                        {
                            name: "react",
                            test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/,
                            priority: 30,
                        },
                    ],
                },
            },
        },
    },
    server: {
        host: true,
        port: Number(process.env.PORT) || 5173,
    },
});
