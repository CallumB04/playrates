import { describe, expect, it } from "vitest";
import type {
    CommunityMessage,
    PatchNote,
    PatchNoteItem,
} from "@playrates/shared";
import {
    chaptersOf,
    headlineOf,
    linkedRelease,
    previewOf,
    reaching,
} from "./chapters";

const release = (id: number, title: string) =>
    ({ id, patchNote: { title } }) as CommunityMessage;
const items = (kind: PatchNoteItem["kind"], count: number): PatchNoteItem[] =>
    Array.from({ length: count }, (_, i) => ({
        kind,
        text: `${kind} ${i}`,
        link: null,
    }));

describe("chaptersOf", () => {
    it("puts the small releases under the big one before them, newest first", () => {
        const chapters = chaptersOf([
            release(1, "v1.0 - Launch"),
            release(2, "v1.0.1"),
            release(3, "v1.0.2"),
            release(4, "v1.1"),
        ]);
        expect(
            chapters.map((c) => [c.major.id, c.patches.map((p) => p.id)])
        ).toEqual([
            [4, []],
            [1, [3, 2]],
        ]);
    });

    it("starts a chapter with whatever comes first, even a small release", () => {
        expect(chaptersOf([release(1, "v1.0.1")])[0]!.major.id).toBe(1);
        expect(chaptersOf([])).toEqual([]);
    });
});

describe("a linked release", () => {
    it("is read from the address, and nothing else is", () => {
        expect(linkedRelease("#message-12")).toBe(12);
        expect(linkedRelease("#comments")).toBeNull();
        expect(linkedRelease("")).toBeNull();
    });

    it("stretches how many are drawn as far as itself", () => {
        expect(reaching(5, 11)).toBe(12);
        expect(reaching(5, 2)).toBe(5);
        expect(reaching(5, -1)).toBe(5);
    });
});

describe("previewOf", () => {
    it("keeps back what's past the limit, new things shown first", () => {
        const { shown, rest } = previewOf(
            [...items("fix", 8), ...items("feature", 2)],
            4
        );
        expect(shown.map((i) => i.kind)).toEqual([
            "feature",
            "feature",
            "fix",
            "fix",
        ]);
        expect(rest).toHaveLength(6);
    });

    it("shows one or two over rather than a button for them", () => {
        expect(previewOf(items("fix", 6), 4).rest).toEqual([]);
        expect(previewOf(items("fix", 7), 4).rest).toHaveLength(3);
    });
});

describe("headlineOf", () => {
    const note = (over: Partial<PatchNote>): PatchNote => ({
        title: "v1.2.1",
        intro: null,
        items: [],
        outro: null,
        ...over,
    });

    it("is the first new thing, whatever order they were written in", () => {
        expect(
            headlineOf(
                note({ items: [...items("fix", 2), ...items("feature", 2)] })
            )
        ).toBe("feature 0");
    });

    it("falls back to the message, then to nothing", () => {
        expect(headlineOf(note({ intro: "One.\n\nTwo." }))).toBe("One.");
        expect(headlineOf(note({}))).toBe("");
        expect(headlineOf(null)).toBe("");
    });
});
