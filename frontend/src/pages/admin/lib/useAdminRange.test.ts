import { expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useAdminRange } from "./useAdminRange";

it("keeps the period from one page to the next", () => {
    const first = renderHook(() => useAdminRange());
    expect(first.result.current[0]).toBe("30d");
    act(() => first.result.current[1]("90d"));
    expect(first.result.current[0]).toBe("90d");
    first.unmount();
    expect(renderHook(() => useAdminRange()).result.current[0]).toBe("90d");
});
