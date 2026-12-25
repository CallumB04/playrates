import { describe, expect, it } from "vitest";
import type { AdminWelcomePath } from "@playrates/shared";
import { pathLines } from "./welcomePath";

const at = (minute: number) =>
    new Date(Date.UTC(2026, 11, 25, 12, minute)).toISOString();

const path = (over: Partial<AdminWelcomePath> = {}): AdminWelcomePath => ({
    joinedAt: at(0),
    confirmedAt: at(0),
    usernameAt: at(0),
    finishedAt: null,
    firstLogAt: null,
    events: [],
    errors: [],
    ...over,
});

describe("pathLines", () => {
    it("leaves out what happened in the moment of signing up", () => {
        expect(pathLines(path()).map((l) => l.text)).toEqual(["Signed up"]);
    });

    it("puts steps, presses and errors in the order they happened", () => {
        const lines = pathLines(
            path({
                confirmedAt: at(2),
                usernameAt: at(3),
                finishedAt: at(9),
                firstLogAt: at(8),
                events: [
                    { step: "you", action: "open", at: at(4) },
                    { step: "you", action: "skip", at: at(5) },
                    { step: "games", action: "open", at: at(6) },
                    { step: "games", action: "next", at: at(8) },
                ],
                errors: [{ message: "Down", path: "/", at: at(7) }],
            })
        );
        expect(lines.map((l) => l.text)).toEqual([
            "Signed up",
            "Confirmed their email",
            "Picked a username",
            "Opened “Name and picture”",
            "Pressed Skip",
            "Opened “Games they’ve played”",
            "Hit an error on /: Down",
            "Pressed Continue",
            "Logged their first game",
            "Finished the welcome",
        ]);
        expect(lines[6]!.tone).toBe("bad");
    });

    it("says when someone left for the import, or had nothing to rate", () => {
        const lines = pathLines(
            path({
                events: [
                    { step: "rate", action: "pass", at: at(1) },
                    { step: "games", action: "import", at: at(2) },
                ],
            })
        );
        expect(lines.slice(1).map((l) => l.text)).toEqual([
            "Moved on, with nothing to ask",
            "Left for the Steam import",
        ]);
    });
});
