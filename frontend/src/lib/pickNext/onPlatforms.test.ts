import { describe, expect, it } from "vitest";
import type { PickCandidate, PickSource } from "@playrates/shared";
import { onPlatforms, poolPlatforms } from "./onPlatforms";

const LIST: PickSource = { kind: "list", id: 7, name: "Replays" };

const candidate = (
    id: number,
    backlogLogs: PickCandidate["backlogLogs"],
    sources: PickSource[] = [{ kind: "backlog" }],
    systems?: string[]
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
    systems,
});

const both = candidate(1, [
    { id: 10, system: "ps5", hype: 5 },
    { id: 11, system: "switch", hype: null },
    { id: 12, system: "steam", hype: 2 },
]);
const unset = candidate(2, [{ id: 20, system: null, hype: null }], undefined, [
    "steam",
]);
const listed = candidate(
    3,
    [{ id: 30, system: "ps5", hype: null }],
    [{ kind: "backlog" }, LIST],
    ["ps5", "switch"]
);
const onlyListed = candidate(5, [], [LIST], ["switch"]);

describe("poolPlatforms", () => {
    it("names each platform once, and copes with an older API", () => {
        expect(
            poolPlatforms([both, unset, listed, candidate(4, undefined)])
        ).toEqual(["ps5", "switch", "steam"]);
    });

    it("counts what a list's games are out on", () => {
        expect(poolPlatforms([onlyListed])).toEqual(["switch"]);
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

    it("goes by what a list's games are out on", () => {
        expect(onPlatforms([onlyListed], ["switch"])).toEqual([onlyListed]);
        expect(onPlatforms([onlyListed], ["ps5"])).toEqual([]);
    });

    it("keeps a backlog game with no platform set where it's out on one chosen", () => {
        expect(onPlatforms([unset], ["steam"])[0]?.backlogLogId).toBe(20);
        expect(onPlatforms([unset], ["ps5"])).toEqual([]);
    });

    it("counts a game as the list's where its backlog log is for another platform", () => {
        expect(onPlatforms([listed], ["switch"])).toEqual([
            { ...listed, sources: [LIST] },
        ]);
    });

    it("drops the backlog's games when an older API can't say what they're on", () => {
        expect(onPlatforms([candidate(4, undefined)], ["ps5"])).toEqual([]);
    });
});
