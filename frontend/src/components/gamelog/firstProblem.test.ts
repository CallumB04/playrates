import { describe, expect, it } from "vitest";
import { emptyDraft } from "./logEditorReducer";
import { firstProblem, mustNameConsole, newTab, type LogTab } from "./logTabs";

const on = (key: string, draft: Partial<LogTab["draft"]> = {}): LogTab => ({
    ...newTab(),
    key,
    logId: 1,
    original: { ...emptyDraft, status: "played", system: "ps5" },
    draft: { ...emptyDraft, status: "played", system: "ps5", ...draft },
});

describe("firstProblem", () => {
    it("asks for the console when there's more than one log", () => {
        const tabs = [on("a"), on("b", { system: "" })];
        expect(firstProblem(tabs, tabs)).toMatchObject({
            key: "b",
            about: "console",
        });
    });

    it("points at the tab whose figures don't add up", () => {
        const tabs = [on("a"), on("b", { hoursPlayed: "ages" })];
        expect(firstProblem(tabs, tabs)).toMatchObject({
            key: "b",
            about: "details",
        });
    });

    it("lets sound tabs through", () => {
        const tabs = [on("a"), on("b")];
        expect(firstProblem(tabs, tabs)).toBeNull();
    });
});

describe("mustNameConsole", () => {
    it("offers no console only to a game's one log", () => {
        expect(mustNameConsole(on("a"), [on("a")])).toBe(false);
        expect(mustNameConsole(on("a"), [on("a"), on("b")])).toBe(true);
    });
});
