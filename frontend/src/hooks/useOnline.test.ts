import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useOnline } from "./useOnline";
import { goOffline, goOnline } from "../test/offline";

afterEach(() => vi.restoreAllMocks());

describe("useOnline", () => {
    it("follows the connection as it goes and comes back", () => {
        const { result } = renderHook(() => useOnline());
        expect(result.current).toBe(true);

        goOffline();
        expect(result.current).toBe(false);

        goOnline();
        expect(result.current).toBe(true);
    });
});
