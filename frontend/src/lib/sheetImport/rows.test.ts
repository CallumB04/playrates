import { describe, expect, it } from "vitest";
import type { SheetMatch } from "@playrates/shared";
import {
    importFrom,
    readRows,
    reviewOrder,
    startingDrafts,
    type Choices,
} from "./rows";

const sheet = {
    headers: ["Game", "Status", "Score", "Hours", "Platform", "Start", "End"],
    rows: [
        ["Hades", "Beaten", "4.5", "40", "Switch", "02/01/2024", "03/02/2024"],
        ["", "Beaten", "", "", "", "", ""],
        ["Celeste", "Dropped", "", "", "", "13/05/2024", "01/05/2024"],
        ["Tunic", "Skip me", "", "", "", "", ""],
        ["Outer Wilds", "", "", "", "Toaster", "", ""],
    ],
};
const mapping = [
    "title",
    "status",
    "rating",
    "hours",
    "platform",
    "started",
    "finished",
] as const;
const choices: Choices = {
    scale: 5,
    statuses: { Beaten: "finished", Dropped: "shelved", "Skip me": "skip" },
    systems: { Switch: "nintendo-switch", Toaster: null },
    fallback: "backlog",
};

describe("readRows", () => {
    const rows = readRows(sheet, [...mapping], choices);

    it("reads each row with the member's choices", () => {
        expect(rows[0]).toEqual({
            index: 0,
            title: "Hades",
            status: "played",
            playedStatus: "finished",
            rating: 9,
            hours: 40,
            system: "nintendo-switch",
            startDate: "2024-01-02",
            finishDate: "2024-02-03",
        });
    });

    it("leaves out a row with no name, and one they chose to skip", () => {
        expect(rows.map((r) => r.title)).toEqual([
            "Hades",
            "Celeste",
            "Outer Wilds",
        ]);
    });

    it("drops a finish before the start, and a blank status takes the fallback", () => {
        expect(rows[1]).toMatchObject({
            startDate: "2024-05-13",
            finishDate: null,
        });
        expect(rows[2]).toMatchObject({ status: "backlog", system: null });
    });

    it("reads nothing without a column of names", () => {
        expect(readRows(sheet, [null, "status"], choices)).toEqual([]);
    });
});

describe("drafts", () => {
    const rows = readRows(sheet, [...mapping], choices);
    const game = (id: number) => ({
        id,
        title: `Game ${id}`,
        coverUrl: null,
        releaseDate: null,
    });
    const matches: SheetMatch[] = [
        { game: game(1), sure: true, logged: false },
        { game: game(2), sure: false, logged: false },
        { game: null, sure: false, logged: false },
    ];

    it("ticks every game found to start with, unsure or not", () => {
        expect(startingDrafts(rows, matches).map((d) => d.include)).toEqual([
            true,
            true,
            false,
        ]);
        expect(startingDrafts(rows, [])[0]!.game).toBeNull();
    });

    it("puts the ones to check first: unsure, then not found", () => {
        expect(
            reviewOrder(startingDrafts(rows, matches)).map((d) => d.row.title)
        ).toEqual(["Celeste", "Outer Wilds", "Hades"]);
    });

    it("sends the ticked rows with a game, each game once", () => {
        const drafts = startingDrafts(rows, matches).map((d) => ({
            ...d,
            include: true,
            game: d.game ?? game(1),
        }));
        expect(importFrom(drafts).map((r) => [r.gameId, r.status])).toEqual([
            [1, "played"],
            [2, "played"],
        ]);
    });
});
