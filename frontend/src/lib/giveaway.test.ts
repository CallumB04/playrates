import { afterEach, describe, expect, it, vi } from "vitest";
import type { GiveawayPerson } from "@playrates/shared";
import {
    inviteDue,
    noteInvite,
    noteWheel,
    ticketsOf,
    timeLeft,
    wheelDue,
    wheelPeople,
    WHEEL_SEGMENTS,
} from "./giveaway";

const END = "2027-01-27T20:00:00Z";
const before = (ms: number) => Date.parse(END) - ms;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const person = (username: string): GiveawayPerson => ({
    username,
    avatarUrl: null,
    accent: "violet",
    open: true,
});

afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
});

describe("timeLeft", () => {
    it("counts in days, then by the clock on the last one", () => {
        expect(timeLeft(END, before(12 * DAY))).toBe("Ends in 12 days");
        expect(timeLeft(END, before(DAY))).toBe("Ends in 1 day");
        expect(timeLeft(END, before(DAY - 60_000))).toBe(
            "Ends in 23 hr 59 min"
        );
        expect(timeLeft(END, before(12 * 60_000))).toBe("Ends in 12 min");
        expect(timeLeft(END, before(30_000))).toBe("Ends in under a minute");
        expect(timeLeft(END, before(0))).toBe("Finished");
    });
});

describe("the first look", () => {
    it("opens the invite once for each giveaway", () => {
        expect(inviteDue("one", "u-1")).toBe(true);
        noteInvite("one", "u-1");
        expect(inviteDue("one", "u-1")).toBe(false);
        expect(inviteDue("two", "u-1")).toBe(true);
        // Somebody else on the same browser hasn’t seen it.
        expect(inviteDue("one", "u-2")).toBe(true);
    });

    it("stays shut where the browser can't remember", () => {
        const blocked = () => {
            throw new Error("blocked");
        };
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
        expect(inviteDue("one", "u-1")).toBe(false);
        expect(() => noteInvite("one", "u-1")).not.toThrow();
    });
});

describe("ticketsOf", () => {
    it("says one ticket and many tickets", () => {
        expect(ticketsOf(1)).toBe("1 ticket");
        expect(ticketsOf(1200)).toBe("1,200 tickets");
    });
});

describe("the wheel", () => {
    it("opens once on a device, and only for a few days after the draw", () => {
        const now = Date.parse(END) + HOUR;
        expect(wheelDue(END, now)).toBe(true);
        noteWheel(END);
        expect(wheelDue(END, now)).toBe(false);

        localStorage.clear();
        expect(wheelDue(END, Date.parse(END) + 10 * DAY)).toBe(false);
    });

    it("stays shut where the browser can't remember it was seen", () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("blocked");
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("blocked");
        });
        expect(wheelDue(END, Date.parse(END))).toBe(false);
        expect(() => noteWheel(END)).not.toThrow();
    });

    it("has the winner on it once, whoever else is", () => {
        const people = wheelPeople(
            { faces: [person("ana"), person("bo"), person("cy")] },
            person("bo")
        );
        expect(people).toHaveLength(WHEEL_SEGMENTS);
        expect(people[0]!.username).toBe("bo");
        expect(people.filter((p) => p.username === "bo")).toHaveLength(1);
    });

    it("leaves the rest unnamed when nobody else can be shown", () => {
        const people = wheelPeople({ faces: [] }, person("bo"));
        expect(people.filter((p) => p.username === null)).toHaveLength(
            WHEEL_SEGMENTS - 1
        );
    });
});
