import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { whenSettled } from "./whenSettled";

describe("whenSettled", () => {
    let busy = 0;
    beforeEach(() => {
        busy = 0;
        vi.useFakeTimers();
        const now = performance.now.bind(performance);
        vi.spyOn(performance, "now").mockImplementation(() => now() + busy);
    });
    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it("runs once the page has been quiet for a moment", () => {
        const run = vi.fn();
        whenSettled(run);
        vi.advanceTimersByTime(500);
        expect(run).not.toHaveBeenCalled();
        vi.advanceTimersByTime(2000);
        expect(run).toHaveBeenCalledOnce();
    });

    it("starts counting again when the page was busy", () => {
        const run = vi.fn();
        whenSettled(run);
        vi.advanceTimersByTime(500);
        busy += 300;
        vi.advanceTimersByTime(600);
        expect(run).not.toHaveBeenCalled();
        vi.advanceTimersByTime(100);
        expect(run).toHaveBeenCalledOnce();
    });

    it("waits for the page to finish loading, and gives up on one that doesn't", () => {
        const state = vi
            .spyOn(document, "readyState", "get")
            .mockReturnValue("interactive");
        const run = vi.fn();
        whenSettled(run);
        vi.advanceTimersByTime(11_000);
        state.mockReturnValue("complete");
        vi.advanceTimersByTime(2000);
        expect(run).not.toHaveBeenCalled();
    });

    it("does nothing once cancelled", () => {
        const run = vi.fn();
        whenSettled(run)();
        vi.advanceTimersByTime(2000);
        expect(run).not.toHaveBeenCalled();
    });
});
