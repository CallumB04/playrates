import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HERO_MS, useHeroCycle } from "./useHeroCycle";

let hero: HTMLElement;
let reduced = false;

const cycle = (ids = [1, 2, 3]) =>
    renderHook((props: number[]) => useHeroCycle({ current: hero }, props), {
        initialProps: ids,
    });
const wait = (ms = HERO_MS) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
    vi.useFakeTimers();
    reduced = false;
    hero = document.createElement("section");
    hero.innerHTML = "<button>Update</button>";
    document.body.append(hero);
    vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
            ({
                matches: reduced && query.includes("reduced-motion"),
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList
    );
});
afterEach(() => {
    hero.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("useHeroCycle", () => {
    it("moves on to the next game by itself, round and round", () => {
        const { result } = cycle();
        expect(result.current.at).toBe(0);
        wait();
        expect(result.current.at).toBe(1);
        wait();
        wait();
        expect(result.current.at).toBe(0);
    });

    it("stops for the visit once a game is chosen, or stepped to", () => {
        const { result } = cycle();
        act(() => result.current.open(3));
        wait(HERO_MS * 3);
        expect(result.current.at).toBe(2);
        act(() => result.current.step(1));
        expect(result.current.at).toBe(0);
        act(() => result.current.step(-1));
        expect(result.current.at).toBe(2);
    });

    it("waits while the keyboard is on it, a popup is open or the tab is hidden", () => {
        const { result } = cycle();
        hero.querySelector("button")!.focus();
        wait();
        expect(result.current.at).toBe(0);
        hero.querySelector("button")!.blur();

        const popup = document.createElement("div");
        popup.setAttribute("aria-modal", "true");
        document.body.append(popup);
        wait();
        expect(result.current.at).toBe(0);
        popup.remove();

        const hidden = vi.spyOn(document, "hidden", "get");
        hidden.mockReturnValue(true);
        wait();
        expect(result.current.at).toBe(0);
        hidden.mockReturnValue(false);
        wait();
        expect(result.current.at).toBe(1);
    });

    it("starts its time again once they've left it alone", () => {
        const { result } = cycle();
        wait(HERO_MS - 2000);
        hero.querySelector("button")!.focus();
        wait(3000);
        hero.querySelector("button")!.blur();
        wait(HERO_MS - 1000);
        expect(result.current.at).toBe(0);
        wait(1000);
        expect(result.current.at).toBe(1);
    });

    it("waits while the pointer is on it", () => {
        const { result } = cycle();
        const matches = vi.spyOn(hero, "matches").mockReturnValue(true);
        wait(HERO_MS * 2);
        expect(result.current.at).toBe(0);
        matches.mockRestore();
        wait();
        expect(result.current.at).toBe(1);
    });

    it("stands still for less motion", () => {
        reduced = true;
        const { result } = cycle();
        wait(HERO_MS * 2);
        expect(result.current.at).toBe(0);
    });

    it("keeps the game it's on when an update moves it up the order", () => {
        const { result, rerender } = cycle();
        act(() => result.current.open(3));
        rerender([3, 1, 2]);
        expect(result.current.at).toBe(0);
    });
});
