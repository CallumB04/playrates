import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist";
import "@fontsource-variable/readex-pro";
import "@fontsource-variable/geist-mono";
// Fonts a member can set their name in. Declared only: each downloads the
// first time a name on screen uses it.
import "@fontsource/silkscreen/latin-400.css";
import "@fontsource/orbitron/latin-700.css";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/vt323/latin-400.css";
import "@fontsource/press-start-2p/latin-400.css";
import "@fontsource/bungee/latin-400.css";
import "@fontsource/permanent-marker/latin-400.css";
import "./styles/theme.css";
import App from "./App.tsx";
import { AppProviders } from "./app/AppProviders.tsx";
import { queryClient } from "./app/queryClient.ts";
import { installErrorReporting } from "./lib/errorReporting.ts";
import { watchInstallOffer } from "./lib/installPrompt.ts";
import { surviveTranslation } from "./lib/translatedPage.ts";

surviveTranslation();
installErrorReporting();
watchInstallOffer();
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {
            // Without it the site works as it always has: no offline page,
            // no pushes.
        });
    });
}

/* What the member has seen, kept on the device so the app has something
   to show offline. Not part of the first load: nothing reads it sooner. */
void import("./app/startOfflineCache")
    .then(({ startOfflineCache }) => startOfflineCache(queryClient))
    .catch(() => {
        // Online only, as it always was.
    });

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <AppProviders>
            <App />
        </AppProviders>
    </StrictMode>
);
