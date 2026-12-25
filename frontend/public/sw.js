/*
 * PlayRates' service worker. Four jobs:
 *
 * - The app opens offline. It keeps every file the build lists in
 *   /asset-manifest.json (their names change with their contents, so a kept
 *   file is never a stale one) and a copy of the last page it loaded, which
 *   every page shares. Pages still come from the network first, so a deploy
 *   lands at once; the copy is only for when there is no network.
 * - A page that can't load offline, before anything is kept, gets the
 *   offline page instead of the browser's error.
 * - A push shows as a notification.
 * - Tapping one opens the page it's about, in a tab already open if there
 *   is one.
 *
 * The app's data is not kept here: the app saves its own, on the device,
 * for whoever is signed in. API requests pass straight through.
 */

// Raised with offline.html: a changed worker is what fetches it again.
const OFFLINE_CACHE = "playrates-offline-v2";
const OFFLINE_URL = "/offline.html";
const ASSET_CACHE = "playrates-assets-v1";
const SHELL_CACHE = "playrates-shell-v1";
const SHELL_KEY = "/__shell";
const KEPT = [OFFLINE_CACHE, ASSET_CACHE, SHELL_CACHE];

/* Brings the kept files into line with the build's list: what's new is
   fetched, what's gone is dropped. Checked on a page load at most every
   ten minutes, so browsing doesn't ask again on every click. */
let lastSync = 0;
const syncAssets = async () => {
    if (Date.now() - lastSync < 10 * 60_000) return;
    lastSync = Date.now();
    try {
        const response = await fetch("/asset-manifest.json", {
            cache: "no-store",
        });
        if (!response.ok) return;
        const { files } = await response.json();
        if (!Array.isArray(files)) return;
        const cache = await caches.open(ASSET_CACHE);
        const listed = new Set(files);
        for (const request of await cache.keys()) {
            const path = new URL(request.url).pathname;
            if (!listed.has(path)) await cache.delete(request);
        }
        const kept = new Set(
            (await cache.keys()).map((r) => new URL(r.url).pathname)
        );
        // One at a time: a phone on a weak signal shouldn't open dozens.
        for (const file of files) {
            if (kept.has(file)) continue;
            try {
                // The page may have just fetched it, and it never changes.
                await cache.add(file);
            } catch {
                // Missed this time; the next sync tries again.
            }
        }
    } catch {
        lastSync = 0;
    }
};

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(OFFLINE_CACHE)
            .then((cache) =>
                cache.add(new Request(OFFLINE_URL, { cache: "reload" }))
            )
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => !KEPT.includes(key))
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    );
});

const isHtml = (response) =>
    (response.headers.get("content-type") || "").includes("text/html");

self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;
    const url = new URL(request.url);

    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response.ok && isHtml(response)) {
                        const copy = response.clone();
                        event.waitUntil(
                            caches
                                .open(SHELL_CACHE)
                                .then((cache) => cache.put(SHELL_KEY, copy))
                                .then(syncAssets)
                        );
                    }
                    return response;
                })
                .catch(async () => {
                    // Any page will do: the app routes once it's running.
                    const shell = await caches.match(SHELL_KEY);
                    return shell || caches.match(OFFLINE_URL);
                })
        );
        return;
    }

    // The build's files: never changed once made, so the kept copy wins.
    if (
        url.origin === self.location.origin &&
        url.pathname.startsWith("/assets/")
    ) {
        event.respondWith(
            caches.match(request).then(
                (kept) =>
                    kept ||
                    fetch(request).then((response) => {
                        if (response.ok) {
                            const copy = response.clone();
                            event.waitUntil(
                                caches
                                    .open(ASSET_CACHE)
                                    .then((cache) => cache.put(request, copy))
                            );
                        }
                        return response;
                    })
            )
        );
    }
});

self.addEventListener("push", (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch {
        // A push we can't read still says something arrived.
    }
    event.waitUntil(
        self.registration.showNotification(data.title || "PlayRates", {
            body: data.body || "",
            icon: "/icon-192.png",
            tag: data.tag,
            data: { url: data.url || "/" },
        })
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const url = new URL(
        event.notification.data?.url || "/",
        self.location.origin
    );
    // Only ever our own pages, whatever the push said.
    const target =
        url.origin === self.location.origin ? url.href : self.location.origin;
    event.waitUntil(
        self.clients
            .matchAll({ type: "window", includeUncontrolled: true })
            .then((windows) => {
                const open = windows.find((w) =>
                    w.url.startsWith(self.location.origin)
                );
                if (open)
                    return open
                        .navigate(target)
                        .then((w) => (w || open).focus());
                return self.clients.openWindow(target);
            })
    );
});
