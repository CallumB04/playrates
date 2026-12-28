import { useSyncExternalStore } from "react";

/** What the top of Home stands on: a picture dark enough to want white
 *  words in the light theme too, or the page's own ground. */
export type HeroTone = "dark" | "page";

let tone: HeroTone = "page";
const listeners = new Set<() => void>();

/** Home says it as the game at its top changes, for the header over it. */
export const setHeroTone = (next: HeroTone): void => {
    if (next === tone) return;
    tone = next;
    listeners.forEach((tell) => tell());
};

const subscribe = (tell: () => void) => {
    listeners.add(tell);
    return () => void listeners.delete(tell);
};

export const useHeroTone = (): HeroTone =>
    useSyncExternalStore(
        subscribe,
        () => tone,
        () => "page"
    );
