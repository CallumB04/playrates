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
const ending = () => screen.getByRole("button", { name: "How it ended" });

describe("StatusPlates", () => {
    it("keeps the four statuses in one row, with one of them pressed", () => {
        plates({ value: "backlog" });
        for (const name of ["Played", "Playing", "Wishlist"]) {
            expect(plate(name)).toHaveAttribute("aria-pressed", "false");
        }
        expect(plate("Backlog")).toHaveAttribute("aria-pressed", "true");
    });

    it("reports a status by name, and leaves the chosen one alone", async () => {
        const onChange = vi.fn();
        plates({ value: "played", onChange });
        await userEvent.click(plate("Played"));
        expect(onChange).not.toHaveBeenCalled();
        await userEvent.click(plate("Playing"));
        expect(onChange).toHaveBeenCalledWith("playing");
    });

    it("counts just played as an answer, once it's played and only then", () => {
        const { unmount } = plates({ value: "played" });
        expect(ending()).toHaveTextContent("Just played");
        unmount();
        plates({ value: "playing" });
        expect(
            screen.queryByRole("button", { name: "How it ended" })
        ).toBeNull();
    });

    it("offers the four endings beside just played, and reports one by name", async () => {
        const onPlayedStatusChange = vi.fn();
        plates({ onPlayedStatusChange });
        await userEvent.click(ending());
        expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(
            [
                expect.stringMatching(/^Just played/),
                expect.stringMatching(/^Finished/),
                expect.stringMatching(/^Mastered/),
                expect.stringMatching(/^Shelved/),
                expect.stringMatching(/^Retired/),
            ]
        );
        await userEvent.click(screen.getByRole("option", { name: /Retired/ }));
        expect(onPlayedStatusChange).toHaveBeenCalledWith("retired");
    });

    /* Null, not a fifth status: played_status has a CHECK constraint listing
       only the four. */
    it("goes back to just played with nothing in its place", async () => {
        const onPlayedStatusChange = vi.fn();
        plates({ playedStatus: "finished", onPlayedStatusChange });
        expect(ending()).toHaveTextContent("Finished");
        await userEvent.click(ending());
        await userEvent.click(
            screen.getByRole("option", { name: /Just played/ })
        );
        expect(onPlayedStatusChange).toHaveBeenCalledWith(null);
    });
});
