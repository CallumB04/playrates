import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { closeFeedback, openFeedback, useFeedbackBox } from "./feedbackBox";

describe("feedbackBox", () => {
    it("opens from anywhere on the page it was asked for, and closes", () => {
        window.history.replaceState(null, "", "/library?q=zelda");
        const { result } = renderHook(() => useFeedbackBox());
        expect(result.current).toBeNull();

        act(() => openFeedback());
        expect(result.current).toBe("/library");

        act(() => closeFeedback());
        expect(result.current).toBeNull();
    });
});
