import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { setHeroTone, useHeroTone } from "./heroTone";

it("tells the header what Home's top stands on, as it changes", () => {
    const { result } = renderHook(() => useHeroTone());
    expect(result.current).toBe("page");
    act(() => setHeroTone("dark"));
    expect(result.current).toBe("dark");
    act(() => setHeroTone("page"));
    expect(result.current).toBe("page");
});
