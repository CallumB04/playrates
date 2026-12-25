import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { Game, GameStats } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import ScoreCards from "./ScoreCards";

const game = {
    id: 1,
    title: "Portal",
    criticScore: 90,
    timeToBeat: null,
} as Game;
const stats = {
    logCount: 29,
    avgHoursPlayed: 12.5,
    avgCompletion: 0.5,
    ratingCount: 0,
} as GameStats;

const render = (
    extra: Partial<Game> = {},
    given: GameStats | undefined = stats
) =>
    renderWithProviders(
        <ScoreCards game={{ ...game, ...extra }} stats={given} />
    );
const value = (term: string) =>
    screen.getByText(term).nextElementSibling?.textContent;

describe("ScoreCards", () => {
    it("sets the critics' score beside what players here put in", () => {
        render();
        expect(value("Critic score, via IGDB")).toContain("90");
        expect(value("Average hours")).toBe("12.5h");
        expect(value("Average achievements")).toContain("50%");
    });

    it("dashes a figure nobody has given, rather than a nought", () => {
        render({ criticScore: null }, {
            ...stats,
            avgHoursPlayed: null,
            avgCompletion: null,
        } as GameStats);
        expect(value("Critic score, via IGDB")).toBe("–");
        expect(value("Average hours")).toBe("–");
        expect(value("Average achievements")).toBe("–");
    });

    it("leaves the chart out until someone has rated it", () => {
        render();
        expect(screen.queryByText(/median/)).toBeNull();
    });

    it("fills the times in once they've been asked for", async () => {
        server.use(
            http.get("http://localhost:3000/api/v1/games/1/time-to-beat", () =>
                HttpResponse.json({
                    timeToBeat: {
                        hastily: 3,
                        normally: 5,
                        completely: 9,
                        count: 4,
                    },
                })
            )
        );
        render({ timeToBeatPending: true });
        expect(screen.queryByText("Main story")).toBeNull();
        expect(await screen.findByText("Main story")).toBeInTheDocument();
    });
});
