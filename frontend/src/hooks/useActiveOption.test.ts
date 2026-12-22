import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useActiveOption } from "./useActiveOption";

describe("useActiveOption", () => {
    it("starts on the first and moves where it's told", () => {
        const { result } = renderHook(() => useActiveOption("1,2,3", 3));
        expect(result.current[0]).toBe(0);
        act(() => result.current[1]((i) => i + 2));
        expect(result.current[0]).toBe(2);
        act(() => result.current[1](1));
        expect(result.current[0]).toBe(1);
    });

    it("goes back to the first when the results change", () => {
        const { result, rerender } = renderHook(
            ({ ids }) => useActiveOption(ids, 3),
            { initialProps: { ids: "1,2,3" } }
        );
        act(() => result.current[1](2));
        rerender({ ids: "4,5,6" });
        expect(result.current[0]).toBe(0);
    });

    it("never points past the last result", () => {
        const { result, rerender } = renderHook(
            ({ count }) => useActiveOption("same", count),
            { initialProps: { count: 3 } }
        );
        act(() => result.current[1](2));
        rerender({ count: 1 });
        expect(result.current[0]).toBe(0);
    });
});
