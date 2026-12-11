import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { OFFLINE_CHANGE_MESSAGE } from "./offline";
import {
    errorToastText,
    onUnhandledSaveError,
    RATE_LIMITED_MESSAGE,
    recordSaveFailure,
    resetSaveErrors,
    SAVE_FAILED_MESSAGE,
    saveErrorMessage,
    settleSaveFailure,
    UNREACHABLE_MESSAGE,
} from "./saveErrors";

afterEach(() => {
    resetSaveErrors();
    vi.unstubAllGlobals();
});

describe("saveErrorMessage", () => {
    it("says a 429 in plain words, never the status code", () => {
        expect(
            saveErrorMessage(
                new ApiError("Request failed with status code 429", 429)
            )
        ).toBe(RATE_LIMITED_MESSAGE);
    });

    it("says it was for being offline", () => {
        expect(saveErrorMessage(new ApiError("x", undefined, "offline"))).toBe(
            OFFLINE_CHANGE_MESSAGE
        );
        vi.stubGlobal("navigator", { onLine: false });
        expect(saveErrorMessage(new ApiError("x", 500))).toBe(
            OFFLINE_CHANGE_MESSAGE
        );
    });

    it("says the site couldn’t be reached when no answer came", () => {
        expect(saveErrorMessage(new ApiError("Network Error"))).toBe(
            UNREACHABLE_MESSAGE
        );
    });

    it("falls back to the caller’s words, or its own", () => {
        const failure = new ApiError("Internal", 500);
        expect(saveErrorMessage(failure)).toBe(SAVE_FAILED_MESSAGE);
        expect(saveErrorMessage(failure, "Couldn’t add that")).toBe(
            "Couldn’t add that"
        );
        expect(saveErrorMessage(new Error("boom"))).toBe(SAVE_FAILED_MESSAGE);
    });
});

describe("the default toast’s bookkeeping", () => {
    it("raises the default only when no error toast followed the failure", () => {
        const heard = vi.fn();
        onUnhandledSaveError(heard);

        recordSaveFailure("first", 1000);
        settleSaveFailure("first", 1000);
        expect(heard).toHaveBeenCalledWith("first");

        recordSaveFailure("second", 2000);
        errorToastText("Couldn’t save", 2001);
        settleSaveFailure("second", 2000);
        expect(heard).toHaveBeenCalledTimes(1);
    });

    it("gives a screen’s own error the reason, just after a 429", () => {
        recordSaveFailure(new ApiError("Too many", 429), 1000);
        expect(errorToastText("Couldn’t save", 1500)).toBe(
            RATE_LIMITED_MESSAGE
        );
        expect(errorToastText("Couldn’t save", 5000)).toBe("Couldn’t save");
    });

    it("lets go of a listener only when it is the current one", () => {
        const first = vi.fn();
        const stop = onUnhandledSaveError(first);
        const second = vi.fn();
        onUnhandledSaveError(second);
        stop();

        settleSaveFailure("x", 1);
        expect(second).toHaveBeenCalled();
        expect(first).not.toHaveBeenCalled();
    });
});
