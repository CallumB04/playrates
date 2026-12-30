import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import {
    isFinal,
    resetRetries,
    retryUntilSaved,
    RETRY_MS,
} from "./retryUntilSaved";

const refusal = (status: number) => new ApiError("No", status);

beforeEach(() => {
    vi.useFakeTimers();
    resetRetries();
});
afterEach(() => vi.useRealTimers());

describe("retryUntilSaved", () => {
    it("keeps trying until it goes through, then stops", async () => {
        const send = vi
            .fn()
            .mockRejectedValueOnce(new Error("offline"))
            .mockRejectedValueOnce(new Error("offline"))
            .mockResolvedValue(undefined);
        retryUntilSaved("a", send);
        await vi.advanceTimersByTimeAsync(RETRY_MS[0]);
        expect(send).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(RETRY_MS[1]);
        expect(send).toHaveBeenCalledTimes(3);
        await vi.advanceTimersByTimeAsync(600_000);
        expect(send).toHaveBeenCalledTimes(3);
    });

    it("tries one thing once at a time", () => {
        const send = vi.fn(() => new Promise(() => {}));
        retryUntilSaved("a", send);
        retryUntilSaved("a", send);
        expect(send).toHaveBeenCalledTimes(1);
    });

    it("lets go of what's refused for good", async () => {
        const send = vi.fn().mockRejectedValue(refusal(409));
        retryUntilSaved("a", send);
        await vi.advanceTimersByTimeAsync(600_000);
        expect(send).toHaveBeenCalledTimes(1);
    });

    it("tells a refusal from a bad moment", () => {
        expect(isFinal(refusal(403))).toBe(true);
        expect(isFinal(refusal(503))).toBe(false);
        expect(isFinal(new Error("offline"))).toBe(false);
    });
});
