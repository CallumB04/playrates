import { describe, expect, it } from "vitest";
import { wrappedState } from "./wrappedState";

const base = {
    year: 2026,
    opensOn: "2026-12-10",
    open: false,
    publishedAt: null,
    emailed: false,
};

describe("wrappedState", () => {
    it("can't be sent before it opens", () => {
        expect(wrappedState(base)).toBe("early");
    });

    it("is ready to send once open and not sent", () => {
        expect(wrappedState({ ...base, open: true })).toBe("ready");
    });

    it("is published once an admin has published it, open or not", () => {
        expect(
            wrappedState({
                ...base,
                open: true,
                publishedAt: "2026-12-10T09:00:00Z",
            })
        ).toBe("published");
        expect(
            wrappedState({ ...base, publishedAt: "2026-12-10T09:00:00Z" })
        ).toBe("published");
    });
});
