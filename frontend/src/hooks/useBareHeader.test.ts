import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useBareHeader } from "./useBareHeader";

let header: HTMLElement;
const scrollTo = (y: number) =>
    act(() => {
        Object.defineProperty(window, "scrollY", {
            value: y,
            configurable: true,
        });
        window.dispatchEvent(new Event("scroll"));
    });

beforeEach(() => {
    header = document.createElement("header");
    header.innerHTML = '<button aria-expanded="false">Library</button>';
});
afterEach(() => scrollTo(0));

const bare = (enabled = true) =>
    renderHook(() => useBareHeader({ current: header }, enabled)).result;

describe("useBareHeader", () => {
    it("goes without its bar at the top, and has it back once scrolled", () => {
        const result = bare();
        expect(result.current).toBe(true);
        scrollTo(200);
        expect(result.current).toBe(false);
        scrollTo(0);
        expect(result.current).toBe(true);
    });

    it("has its bar while one of its menus is open", async () => {
        const result = bare();
        header.firstElementChild!.setAttribute("aria-expanded", "true");
        await waitFor(() => expect(result.current).toBe(false));
        header.firstElementChild!.setAttribute("aria-expanded", "false");
        await waitFor(() => expect(result.current).toBe(true));
    });

    it("always has its bar on other pages", () => {
        expect(bare(false).current).toBe(false);
    });
});
