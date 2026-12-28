import { useEffect, useState, type RefObject } from "react";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";

/** How long each game holds the top before the next takes it. */
export const HERO_MS = 8000;
const KEY = "playrates-home-cycle";

const wasPaused = (): boolean => {
    try {
        return window.localStorage.getItem(KEY) === "off";
    } catch {
        return false;
    }
};
const keepPaused = (paused: boolean) => {
    try {
        if (paused) window.localStorage.setItem(KEY, "off");
        else window.localStorage.removeItem(KEY);
    } catch {
        // Storage is off: it lasts the visit.
    }
};

/** Someone is on it, or looking elsewhere: not the moment to change it. */
const held = (hero: HTMLElement | null): boolean =>
    document.hidden ||
    !hero ||
    hero.matches(":hover, :focus-within") ||
    hero.getBoundingClientRect().bottom < 0 ||
    document.querySelector('[aria-modal="true"]') !== null;

/**
 * Which of the games on the go is at the top of Home, moving on to the
 * next by itself until one is chosen, it's paused (remembered on this
 * device) or less motion was asked for. It waits while the pointer or the
 * keyboard is on it, a popup is open, or the page is out of sight.
 */
export const useHeroCycle = (
    hero: RefObject<HTMLElement | null>,
    ids: number[]
) => {
    const still = usePrefersReducedMotion();
    const [openId, setOpenId] = useState<number | null>(null);
    const [paused, setPaused] = useState(wasPaused);

    // Kept by game, not by place: saving an update reorders them.
    const at = Math.max(0, openId === null ? 0 : ids.indexOf(openId));
    const canRun = !still && ids.length > 1;
    const running = canRun && !paused;
    const nextId = ids[(at + 1) % ids.length] ?? null;

    useEffect(() => {
        if (!running) return;
        const timer = window.setInterval(() => {
            if (!held(hero.current)) setOpenId(nextId);
        }, HERO_MS);
        return () => window.clearInterval(timer);
    }, [running, nextId, hero]);

    const open = (id: number) => {
        setOpenId(id);
        setPaused(true);
    };
    return {
        at,
        /** Whether it could move by itself, and so needs a way to stop. */
        canRun,
        running,
        open,
        step: (by: 1 | -1) => {
            const id = ids[(at + by + ids.length) % ids.length];
            if (id !== undefined && ids.length > 1) open(id);
        },
        toggle: () => {
            keepPaused(running);
            setPaused(running);
        },
    };
};
