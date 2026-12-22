import { describe, expect, it } from "vitest";
import { categoryPath, newThreadPath, subjectLabel } from "./paths";

describe("community paths", () => {
    it("starts a thread from a game, a topic or neither", () => {
        expect(newThreadPath(7)).toBe("/community/new?game=7");
        expect(newThreadPath(undefined, "lfg")).toBe(
            "/community/new?topic=lfg"
        );
        expect(newThreadPath()).toBe("/community/new");
    });

    it("narrows the community to a category, or to all of it", () => {
        expect(categoryPath("games")).toBe("/community?topic=games#threads");
        expect(categoryPath()).toBe("/community");
    });

    it("names a thread's subject by its game, its topic or the patch notes", () => {
        expect(
            subjectLabel({
                kind: "game",
                game: {
                    id: 1,
                    title: "Stray",
                    slug: "stray",
                    coverUrl: null,
                    hasSexualContent: false,
                },
            })
        ).toBe("Stray");
        expect(subjectLabel({ kind: "topic", topic: "retro" })).toBe(
            "Retro and collecting"
        );
        expect(subjectLabel({ kind: "patch_notes" })).toBe("Patch notes");
    });
});
