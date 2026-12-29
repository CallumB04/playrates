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
const ENDINGS = ["Finished", "Mastered", "Shelved", "Retired"];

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

    /* In a menu, testers never found them. */
    it("shows how it ended as soon as it's played, and only then", () => {
        const { unmount } = plates({ value: "played" });
        for (const name of ENDINGS) {
            expect(plate(name)).toHaveAttribute("aria-pressed", "false");
        }
        unmount();
        plates({ value: "playing" });
        for (const name of ENDINGS) {
            expect(screen.queryByRole("button", { name })).toBeNull();
        }
    });

    it("reports an ending by name", async () => {
        const onPlayedStatusChange = vi.fn();
        plates({ onPlayedStatusChange });
        await userEvent.click(plate("Retired"));
        expect(onPlayedStatusChange).toHaveBeenCalledWith("retired");
    });

    /* Null, not a fifth status: played_status has a CHECK constraint listing
       only the four. */
    it("goes back to plain played when the ending is pressed again", async () => {
        const onPlayedStatusChange = vi.fn();
        plates({ playedStatus: "finished", onPlayedStatusChange });
        expect(plate("Finished")).toHaveAttribute("aria-pressed", "true");
        await userEvent.click(plate("Finished"));
        expect(onPlayedStatusChange).toHaveBeenCalledWith(null);
    });
});
