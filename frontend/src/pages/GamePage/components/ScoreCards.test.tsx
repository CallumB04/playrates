import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Game, GameStats } from "@playrates/shared";
import ScoreCards from "./ScoreCards";

const game = { id: 1, title: "Portal", criticScore: 90, logCount: 36 } as Game;
// 29 people between them: the stats count each once.
const stats = {
    logCount: 29,
    avgHoursPlayed: 12.5,
    avgCompletion: 0.5,
} as GameStats;

describe("ScoreCards", () => {
    it("counts the game's logs, not the players behind them", () => {
        render(<ScoreCards game={game} stats={stats} />);
        expect(screen.getByText("Logs").nextElementSibling).toHaveTextContent(
            "36"
        );
        expect(screen.queryByText(/29/)).not.toBeInTheDocument();
    });

    it("says so when the critics haven't scored it", () => {
        render(
            <ScoreCards game={{ ...game, criticScore: null }} stats={stats} />
        );
        expect(screen.getByText("No critic score")).toBeInTheDocument();
    });
});
