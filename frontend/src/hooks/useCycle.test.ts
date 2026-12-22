import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useCycle } from "./useCycle";

const reduced = (on: boolean) =>
    vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
            ({
                matches: on && query.includes("reduce"),
                media: query,
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList
    );

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("useCycle", () => {
    it("moves on every so often, back round to the first", () => {
        reduced(false);
        const { result } = renderHook(() => useCycle(3, 1000));
        expect(result.current).toBe(0);
        act(() => vi.advanceTimersByTime(1000));
        expect(result.current).toBe(1);
        act(() => vi.advanceTimersByTime(2000));
        expect(result.current).toBe(0);
    });

    it("stays on the one there is", () => {
        reduced(false);
        const { result } = renderHook(() => useCycle(1, 1000));
        act(() => vi.advanceTimersByTime(5000));
        expect(result.current).toBe(0);
    });

    it("stays still for anyone who asked for less motion", () => {
        reduced(true);
        const { result } = renderHook(() => useCycle(4, 1000));
        act(() => vi.advanceTimersByTime(5000));
        expect(result.current).toBe(0);
    });

    it("keeps in range when there are fewer than before", () => {
        reduced(false);
        const { result, rerender } = renderHook(({ n }) => useCycle(n, 1000), {
            initialProps: { n: 3 },
        });
        act(() => vi.advanceTimersByTime(2000));
        rerender({ n: 2 });
        expect(result.current).toBe(0);
        rerender({ n: 0 });
        expect(result.current).toBe(0);
    });
});
