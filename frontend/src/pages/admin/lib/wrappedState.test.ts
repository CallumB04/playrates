import { describe, expect, it } from "vitest";
import { wrappedState } from "./wrappedState";

const base = {
    year: 2026,
    opensOn: "2026-12-10",
    open: false,
    sentAt: null,
    emailed: false,
};

describe("wrappedState", () => {
    it("can't be sent before it opens", () => {
        expect(wrappedState(base)).toBe("early");
    });

    it("is ready to send once open and not sent", () => {
        expect(wrappedState({ ...base, open: true })).toBe("ready");
    });

    it("is sent once an admin has sent it, open or not", () => {
        expect(
            wrappedState({
                ...base,
                open: true,
                sentAt: "2026-12-10T09:00:00Z",
            })
        ).toBe("sent");
        expect(wrappedState({ ...base, sentAt: "2026-12-10T09:00:00Z" })).toBe(
            "sent"
        );
    });
});
