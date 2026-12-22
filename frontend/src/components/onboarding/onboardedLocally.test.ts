import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../api/client";
import { isOnboardedLocally, keepOnboarded } from "./onboardedLocally";
import { resetRetries, RETRY_MS } from "../../lib/retryUntilSaved";

beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
});
afterEach(() => {
    vi.useRealTimers();
    resetRetries();
});

describe("keepOnboarded", () => {
    it("remembers the welcome as finished before the save has landed", () => {
        keepOnboarded("u1", () => new Promise(() => {}));

        expect(isOnboardedLocally("u1")).toBe(true);
        expect(isOnboardedLocally("u2")).toBe(false);
    });

    it("tries again after a refused save until one sticks", async () => {
        const send = vi
            .fn()
            .mockRejectedValueOnce(new ApiError("Too many", 429))
            .mockRejectedValueOnce(new ApiError("Network Error"))
            .mockResolvedValue({});

        keepOnboarded("u1", send);
        await vi.advanceTimersByTimeAsync(RETRY_MS[0] + RETRY_MS[1]);

        expect(send).toHaveBeenCalledTimes(3);
        await vi.advanceTimersByTimeAsync(RETRY_MS.at(-1)! * 2);
        expect(send).toHaveBeenCalledTimes(3);
    });

    it("sends once however often it's asked while a save is on its way", () => {
        const send = vi.fn(() => new Promise(() => {}));

        keepOnboarded("u1", send);
        keepOnboarded("u1", send);

        expect(send).toHaveBeenCalledTimes(1);
    });

    it("gives up when signed out, which no retry will change", async () => {
        const send = vi.fn().mockRejectedValue(new ApiError("No", 401));

        keepOnboarded("u1", send);
        await vi.advanceTimersByTimeAsync(RETRY_MS.at(-1)! * 2);

        expect(send).toHaveBeenCalledTimes(1);
    });
});
