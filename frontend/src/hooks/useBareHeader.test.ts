import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useBareHeader } from "./useBareHeader";

const scrollTo = (y: number) =>
    act(() => {
        Object.defineProperty(window, "scrollY", {
            value: y,
            configurable: true,
        });
        window.dispatchEvent(new Event("scroll"));
    });

afterEach(() => scrollTo(0));

const bare = (enabled = true) =>
    renderHook(() => useBareHeader(enabled)).result;

describe("useBareHeader", () => {
    it("goes without its bar at the top, and has it back once scrolled", () => {
        const result = bare();
        expect(result.current).toBe(true);
        scrollTo(200);
        expect(result.current).toBe(false);
        scrollTo(0);
        expect(result.current).toBe(true);
    });

    it("always has its bar on other pages", () => {
        expect(bare(false).current).toBe(false);
    });
});
