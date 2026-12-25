import { describe, expect, it } from "vitest";
import { ApiError } from "../api";
import { memberMessage } from "./errorMessage";

const say = (error: unknown) => memberMessage(error, "That didn’t save.");

describe("memberMessage", () => {
    it("passes on why the API said no", () => {
        expect(say(new ApiError("That name is taken", 409, "taken"))).toBe(
            "That name is taken"
        );
    });

    it("keeps the words for a change refused offline", () => {
        expect(say(new ApiError("You’re offline", undefined, "offline"))).toBe(
            "You’re offline"
        );
    });

    it.each([
        ["a server fault", new ApiError("Internal server error", 500)],
        ["a network failure", new ApiError("Network Error")],
        [
            "a refusal with no words",
            new ApiError("Request failed with status code 413", 413),
        ],
        ["an ordinary error", new Error("x is undefined")],
        ["something that isn't an error", undefined],
    ])("uses the caller's words for %s", (_, error) => {
        expect(say(error)).toBe("That didn’t save.");
    });
});
