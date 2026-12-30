import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { GameStatus, PlayedStatus } from "../../constants/gameStatus";
import { StatusPlates } from "./StatusPlates";

const plates = (
    props: Partial<{
        value: GameStatus;
        playedStatus: PlayedStatus | null;
        onChange: (s: GameStatus) => void;
        onPlayedStatusChange: (s: PlayedStatus | null) => void;
    }> = {}
) =>
    render(
        <StatusPlates
            value="played"
            playedStatus={null}
            onChange={vi.fn()}
            onPlayedStatusChange={vi.fn()}
            {...props}
        />
    );

const plate = (name: string) => screen.getByRole("button", { name });
const played = () => screen.getByRole("button", { name: /^Played/ });
const option = (name: RegExp) => screen.getByRole("option", { name });

describe("StatusPlates", () => {
    it("keeps the four statuses in one row, with one of them pressed", () => {
        plates({ value: "backlog" });
        expect(played()).toBeInTheDocument();
        for (const name of ["Playing", "Wishlist"]) {
            expect(plate(name)).toHaveAttribute("aria-pressed", "false");
        }
        expect(plate("Backlog")).toHaveAttribute("aria-pressed", "true");
    });

    it("reports a status by name, and leaves the chosen one alone", async () => {
        const onChange = vi.fn();
        plates({ value: "backlog", onChange });
        await userEvent.click(plate("Backlog"));
        expect(onChange).not.toHaveBeenCalled();
        await userEvent.click(plate("Playing"));
        expect(onChange).toHaveBeenCalledWith("playing");
    });

    /* As a plain plate until chosen, testers never found the endings. */
    it("chooses played and opens the endings in one press", async () => {
        const onChange = vi.fn();
        plates({ value: "backlog", onChange });
        expect(played()).toHaveAttribute("aria-haspopup", "listbox");

        await userEvent.click(played());
        expect(onChange).toHaveBeenCalledWith("played");
        expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(
            [
                "PlayedJust played",
                "FinishedReached the end",
                "Mastered100% done",
                "ShelvedMight go back",
                "RetiredDone with it",
            ]
        );
    });

    it("opens on plain played, already an answer", async () => {
        const onChange = vi.fn();
        plates({ onChange });
        await userEvent.click(played());
        expect(option(/^Played/)).toHaveAttribute("aria-selected", "true");
        expect(option(/^Finished/)).toHaveAttribute("aria-selected", "false");
        expect(onChange).not.toHaveBeenCalled();
    });

    it("becomes the ending once there is one", () => {
        plates({ playedStatus: "mastered" });
        expect(played()).toHaveTextContent("Mastered");
        expect(played()).toHaveAccessibleName("Played, Mastered");
    });

    it("reports an ending by name", async () => {
        const onPlayedStatusChange = vi.fn();
        plates({ onPlayedStatusChange });
        await userEvent.click(played());
        await userEvent.click(option(/^Retired/));
        expect(onPlayedStatusChange).toHaveBeenCalledWith("retired");
    });

    /* Null, not a fifth status: played_status has a CHECK constraint listing
       only the four. */
    it("reports plain played as nothing at all", async () => {
        const onPlayedStatusChange = vi.fn();
        plates({ playedStatus: "finished", onPlayedStatusChange });
        await userEvent.click(played());
        await userEvent.click(option(/^Played/));
        expect(onPlayedStatusChange).toHaveBeenCalledWith(null);
    });
});
