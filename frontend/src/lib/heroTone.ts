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

/** How many pages have a picture at their top just now: two for a moment, as
 *  one page gives way to the next. */
let backdrops = 0;

/** A page's picture says it's there, for the header over it. Returns what
 *  takes it back. */
export const showBackdrop = (): (() => void) => {
    backdrops += 1;
    listeners.forEach((tell) => tell());
    return () => {
        backdrops -= 1;
        listeners.forEach((tell) => tell());
    };
};

export const useBackdropShown = (): boolean =>
    useSyncExternalStore(
        subscribe,
        () => backdrops > 0,
        () => false
    );
