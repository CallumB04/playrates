import { describe, expect, it } from "vitest";
import type { AdminOnboardingPath } from "@playrates/shared";
import { JOIN_STEP_NOW, pathLines } from "./welcomePath";

const at = (minute: number) =>
    new Date(Date.UTC(2026, 11, 25, 12, minute)).toISOString();

const path = (
    over: Partial<AdminOnboardingPath> = {}
): AdminOnboardingPath => ({
    joinedAt: at(0),
    confirmedAt: at(0),
    usernameAt: at(0),
    finishedAt: null,
    firstLogAt: null,
    aim: null,
    firstAim: null,
    aimAt: null,
    events: [],
    errors: [],
    ...over,
});

it("says where anyone is in one short line", () => {
    expect(JOIN_STEP_NOW.done).toBe("Finished");
    expect(JOIN_STEP_NOW.username).toBe("Not started");
    expect(JOIN_STEP_NOW.visibility).toBe("At privacy");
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
            "Finished onboarding",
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

    it("says what they chose, that they changed it, and how an import went", () => {
        const lines = pathLines(
            path({
                aim: "backlog",
                firstAim: "new",
                aimAt: at(2),
                events: [
                    { step: "question", action: "open", at: at(1) },
                    { step: "question", action: "next", at: at(2) },
                    { step: "genres", action: "back", at: at(3) },
                    { step: "question", action: "next", at: at(4) },
                    {
                        step: "import",
                        action: "open",
                        detail: "steam",
                        at: at(5),
                    },
                    {
                        step: "import",
                        action: "stop",
                        detail: "steam",
                        at: at(6),
                    },
                ],
            })
        );
        expect(lines.slice(1).map((l) => l.text)).toEqual([
            "Opened “What brings you here”",
            "Chose “Find something new”",
            "Went back",
            "Changed it to “Sort out my backlog”",
            "Started a Steam import",
            "Gave up on a Steam import",
        ]);
    });

    it("says what they chose even when the step was never sent", () => {
        const lines = pathLines(
            path({ aim: "around", firstAim: "around", aimAt: at(2) })
        );
        expect(lines[1]!.text).toBe("Chose “Just looking around”");
    });
});
