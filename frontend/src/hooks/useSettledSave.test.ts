import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { SETTLE_MS, useSettledSave } from "./useSettledSave";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useSettledSave", () => {
    it("saves once a value stops changing, with only the last value", () => {
        const save = vi.fn();
        const { result } = renderHook(() => useSettledSave(save));

        for (const score of [6, 7, 8, 9]) {
            act(() => result.current(1, score));
            act(() => vi.advanceTimersByTime(SETTLE_MS / 2));
        }
        expect(save).not.toHaveBeenCalled();

        act(() => vi.advanceTimersByTime(SETTLE_MS));
        expect(save).toHaveBeenCalledTimes(1);
        expect(save).toHaveBeenCalledWith(1, 9);
    });

    it("keeps each key's wait apart", () => {
        const save = vi.fn();
        const { result } = renderHook(() => useSettledSave(save));

        act(() => {
            result.current(1, 4);
            result.current(2, 8);
        });
        act(() => vi.advanceTimersByTime(SETTLE_MS));

        expect(save.mock.calls).toEqual([
            [1, 4],
            [2, 8],
        ]);
    });

    it("saves what's still waiting when it goes, and nothing twice", () => {
        const save = vi.fn();
        const { result, unmount } = renderHook(() => useSettledSave(save));

        act(() => result.current(1, 7));
        unmount();
        expect(save).toHaveBeenCalledWith(1, 7);

        act(() => vi.advanceTimersByTime(SETTLE_MS * 2));
        expect(save).toHaveBeenCalledTimes(1);
    });
});
