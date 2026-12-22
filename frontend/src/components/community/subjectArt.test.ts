import { describe, expect, it } from "vitest";
import { THREAD_TOPICS } from "@playrates/shared";
import { subjectArt, topicCover } from "./subjectArt";

describe("a thread's pictures", () => {
    it("are its game's, the cover standing in where there's no wide art", () => {
        const game = {
            id: 1,
            title: "Stray",
            slug: "stray",
            coverUrl: "cover.jpg",
            artworkUrl: "wide.jpg",
            hasSexualContent: false,
        };
        expect(subjectArt({ id: 1, subject: { kind: "game", game } })).toEqual({
            cover: "cover.jpg",
            backdrop: "wide.jpg",
        });
        expect(
            subjectArt({
                id: 1,
                subject: { kind: "game", game: { ...game, artworkUrl: null } },
            }).backdrop
        ).toBe("cover.jpg");
    });

    it("are drawn for every topic, the same ones each time for a thread", () => {
        const covers = THREAD_TOPICS.flatMap((topic) =>
            [0, 1, 2].map((id) => topicCover(topic, id))
        );
        expect(covers.every(Boolean)).toBe(true);
        expect(new Set(covers).size).toBe(covers.length);
        expect(topicCover("retro", 4)).toBe(topicCover("retro", 1));

        const subject = { kind: "topic", topic: "retro" } as const;
        expect(subjectArt({ id: 4, subject }).cover).toBe(
            topicCover("retro", 4)
        );
    });

    it("are none for the patch notes", () => {
        expect(subjectArt({ id: 1, subject: { kind: "patch_notes" } })).toEqual(
            { cover: null, backdrop: null }
        );
    });
});
