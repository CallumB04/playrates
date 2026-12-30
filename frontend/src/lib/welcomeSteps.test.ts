import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { sendWelcomeStep } from "../api/endpoints/welcome";
import { recordWelcome } from "./welcomeSteps";

vi.mock("../api/endpoints/welcome", () => ({ sendWelcomeStep: vi.fn() }));
const refusal = (status: number) => new ApiError("No", status);
const sent = vi.mocked(sendWelcomeStep);

beforeEach(() => {
    vi.useFakeTimers();
    sent.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

it("tries a lost step again before the next, so they stay in order", async () => {
    sent.mockRejectedValueOnce(new Error("offline"));
    recordWelcome({ step: "question", action: "open" });
    recordWelcome({ step: "question", action: "next" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sent.mock.calls.map(([event]) => event.action)).toEqual([
        "open",
        "open",
        "next",
    ]);
});

it("gives up on one that never lands, and on one that's refused", async () => {
    sent.mockRejectedValue(new Error("offline"));
    recordWelcome({ step: "question", action: "open" });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(sent).toHaveBeenCalledTimes(4);

    sent.mockReset().mockRejectedValue(refusal(400));
    recordWelcome({ step: "question", action: "next" });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(sent).toHaveBeenCalledTimes(1);
});
