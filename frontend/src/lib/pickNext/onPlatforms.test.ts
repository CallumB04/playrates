import { describe, expect, it } from "vitest";
import type { PickCandidate, PickSource } from "@playrates/shared";
import { backlogPlatforms, onPlatforms } from "./onPlatforms";

const LIST: PickSource = { kind: "list", id: 7, name: "Replays" };

const candidate = (
    id: number,
    backlogLogs: PickCandidate["backlogLogs"],
    sources: PickSource[] = [{ kind: "backlog" }]
): PickCandidate => ({
    game: {
        id,
        slug: `game-${id}`,
        title: `Game ${id}`,
        coverUrl: null,
        artworkUrl: null,
        releaseDate: null,
    },
    hype: 5,
    backlogLogId: 10,
    backlogLogs,
    sources,
});

const both = candidate(1, [
    { id: 10, system: "ps5", hype: 5 },
    { id: 11, system: "switch", hype: null },
    { id: 12, system: "steam", hype: 2 },
]);
const unset = candidate(2, [{ id: 20, system: null, hype: null }]);
const listed = candidate(
    3,
    [{ id: 30, system: "ps5", hype: null }],
    [{ kind: "backlog" }, LIST]
);

describe("backlogPlatforms", () => {
    it("names each platform once, and copes with an older API", () => {
        expect(
            backlogPlatforms([both, unset, listed, candidate(4, undefined)])
        ).toEqual(["ps5", "switch", "steam"]);
    });
});

describe("onPlatforms", () => {
    it("leaves the draw alone with none chosen", () => {
        const pool = [both, unset];
        expect(onPlatforms(pool, [])).toBe(pool);
    });

    it("keeps only the backlog games on the ones chosen", () => {
        const kept = onPlatforms([both, unset], ["switch"]);
        expect(kept.map((c) => c.game.id)).toEqual([1]);
    });

    it("goes by the log on a chosen platform, the most hyped of several", () => {
        expect(onPlatforms([both], ["switch"])[0]).toMatchObject({
            backlogLogId: 11,
            hype: null,
        });
        expect(onPlatforms([both], ["switch", "steam"])[0]).toMatchObject({
            backlogLogId: 12,
            hype: 2,
        });
    });

    it("keeps a list's game whatever it's on, no longer as the backlog's", () => {
        expect(onPlatforms([listed], ["switch"])).toEqual([
            { ...listed, sources: [LIST] },
        ]);
    });

    it("drops the backlog's games when an older API can't say what they're on", () => {
        expect(onPlatforms([candidate(4, undefined)], ["ps5"])).toEqual([]);
    });
});
