import { useEffect, useState, type RefObject } from "react";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";

/** How long each game holds the top before the next takes it. */
export const HERO_MS = 15_000;
const TICK_MS = 1000;

/** Someone is on it, or looking elsewhere: not the moment to change it. */
const held = (hero: HTMLElement | null): boolean =>
    document.hidden ||
    !hero ||
    hero.matches(":hover, :focus-within") ||
    hero.getBoundingClientRect().bottom < 0 ||
    document.querySelector('[aria-modal="true"]') !== null;

/**
 * Which of the games on the go is at the top of Home, moving on to the
 * next by itself until one is chosen: that's the way to stop it (WCAG
 * 2.2.2), for as long as they're on the page. It never runs where less
 * motion was asked for, and its time starts again after the pointer or the
 * keyboard has been on it, a popup was open or the page was out of sight.
 */
export const useHeroCycle = (
    hero: RefObject<HTMLElement | null>,
    ids: number[]
) => {
    const still = usePrefersReducedMotion();
    const [openId, setOpenId] = useState<number | null>(null);
    const [chosen, setChosen] = useState(false);

    // Kept by game, not by place: saving an update reorders them.
    const at = Math.max(0, openId === null ? 0 : ids.indexOf(openId));
    const running = !still && !chosen && ids.length > 1;
    const nextId = ids[(at + 1) % ids.length] ?? null;

    useEffect(() => {
        if (!running) return;
        let shown = 0;
        const timer = window.setInterval(() => {
            shown = held(hero.current) ? 0 : shown + TICK_MS;
            if (shown >= HERO_MS) setOpenId(nextId);
        }, TICK_MS);
        return () => window.clearInterval(timer);
    }, [running, nextId, hero]);

    const open = (id: number) => {
        setOpenId(id);
        setChosen(true);
    };
    return {
        at,
        open,
        step: (by: 1 | -1) => {
            const id = ids[(at + by + ids.length) % ids.length];
            if (id !== undefined && ids.length > 1) open(id);
        },
    };
};
