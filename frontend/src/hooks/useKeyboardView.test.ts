import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useKeyboardView } from "./useKeyboardView";

const phone = (height: number, offsetTop = 0) => {
    const view = Object.assign(new EventTarget(), {
        height,
        offsetTop,
        scale: 1,
    });
    vi.stubGlobal("visualViewport", view);
    vi.stubGlobal("innerHeight", 800);
    return (next: Partial<typeof view>, event = "resize") =>
        act(() => {
            Object.assign(view, next);
            view.dispatchEvent(new Event(event));
        });
};

afterEach(() => vi.unstubAllGlobals());

describe("useKeyboardView", () => {
    it("gives what a keyboard leaves of the screen, and lets go with it", () => {
        const change = phone(800);
        const { result } = renderHook(() => useKeyboardView());
        expect(result.current).toBeNull();
        change({ height: 460 });
        expect(result.current).toEqual({ top: 0, height: 460 });
        change({ offsetTop: 90 }, "scroll");
        expect(result.current).toEqual({ top: 90, height: 460 });
        change({ height: 800, offsetTop: 0 });
        expect(result.current).toBeNull();
    });

    it("takes neither the address bar nor a pinch for a keyboard", () => {
        const change = phone(800);
        const { result } = renderHook(() => useKeyboardView());
        change({ height: 720 });
        expect(result.current).toBeNull();
        change({ height: 400, scale: 2 });
        expect(result.current).toBeNull();
    });

    it("stays out of it when off", () => {
        const change = phone(800);
        const { result } = renderHook(() => useKeyboardView(false));
        change({ height: 460 });
        expect(result.current).toBeNull();
    });
});
