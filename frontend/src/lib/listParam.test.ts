import { describe, expect, it } from "vitest";
import { readList, writeList } from "./listParam";

describe("a filter with several values in the address", () => {
    it("reads one value as before, and several as a list", () => {
        expect(
            readList(new URLSearchParams("platform=ds"), "platform")
        ).toEqual(["ds"]);
        expect(
            readList(new URLSearchParams("platform=ds,3ds"), "platform")
        ).toEqual(["ds", "3ds"]);
    });

    it("reads nothing, blanks and repeats as no more than is there", () => {
        expect(readList(new URLSearchParams(""), "platform")).toEqual([]);
        expect(
            readList(new URLSearchParams("platform=ds,,ds,"), "platform")
        ).toEqual(["ds"]);
    });

    it("writes a list, and leaves the key out when it's empty", () => {
        const params = new URLSearchParams("platform=ps5&page=3");
        writeList(params, "platform", ["ds", "3ds"]);
        expect(params.get("platform")).toBe("ds,3ds");
        writeList(params, "platform", []);
        expect(params.has("platform")).toBe(false);
    });
});
