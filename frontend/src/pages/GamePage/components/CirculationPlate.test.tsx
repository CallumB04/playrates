import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CirculationPlate from "./CirculationPlate";

describe("CirculationPlate", () => {
    it("gives each shelf a row with its count and share of every log", () => {
        render(
            <CirculationPlate
                byStatus={{ played: 6, playing: 1, backlog: 3, wishlist: 0 }}
                byPlayedStatus={{}}
                logCount={10}
            />
        );
        expect(screen.getByText("10 players")).toBeInTheDocument();
        const rows = screen
            .getAllByRole("listitem")
            .map((row) => row.textContent);
        expect(rows).toEqual([
            "Played660%",
            "Playing110%",
            "Backlog330%",
            "Wishlist00%",
        ]);
    });

    it("shows how the plays ended over Played, as shares of the plays, endings nobody chose at nought", () => {
        render(
            <CirculationPlate
                byStatus={{ played: 6, backlog: 6 }}
                byPlayedStatus={{ finished: 4, mastered: 1 }}
                logCount={12}
            />
        );
        const played = screen.getByRole("button", { name: /Played/ });
        const endings = () =>
            screen.queryByRole("list", { name: "How the plays ended" });
        expect(endings()).not.toBeInTheDocument();

        // A mouse's hover, then a tap where there's none.
        fireEvent.pointerEnter(played.parentElement!, { pointerType: "mouse" });
        expect(
            [...endings()!.querySelectorAll("li")].map((li) => li.textContent)
        ).toEqual([
            "Just played117%",
            "Finished467%",
            "Mastered117%",
            "Shelved00%",
            "Retired00%",
        ]);
        fireEvent.pointerLeave(played.parentElement!, { pointerType: "mouse" });
        expect(endings()).not.toBeInTheDocument();

        const tap = () => {
            fireEvent.pointerEnter(played.parentElement!, {
                pointerType: "touch",
            });
            fireEvent.pointerDown(played, { pointerType: "touch" });
            // A tap focuses what it lands on before it clicks.
            fireEvent.focus(played);
            fireEvent.click(played, { detail: 1 });
        };
        tap();
        expect(endings()).toBeInTheDocument();
        expect(played).toHaveAttribute("aria-expanded", "true");
        tap();
        expect(endings()).not.toBeInTheDocument();
    });

    it("leaves a mouse's click to its hover, rather than shutting what the hover opened", () => {
        render(
            <CirculationPlate
                byStatus={{ played: 2 }}
                byPlayedStatus={{ finished: 2 }}
                logCount={2}
            />
        );
        const played = screen.getByRole("button", { name: /Played/ });
        fireEvent.pointerEnter(played.parentElement!, { pointerType: "mouse" });
        fireEvent.pointerDown(played, { pointerType: "mouse" });
        fireEvent.click(played, { detail: 1 });
        expect(
            screen.getByRole("list", { name: "How the plays ended" })
        ).toBeInTheDocument();
    });

    it("shows them while Played has the keyboard's focus", () => {
        render(
            <CirculationPlate
                byStatus={{ played: 2 }}
                byPlayedStatus={{ finished: 2 }}
                logCount={2}
            />
        );
        const played = screen.getByRole("button", { name: /Played/ });
        fireEvent.focus(played);
        expect(
            screen.getByRole("list", { name: "How the plays ended" })
        ).toBeInTheDocument();
        fireEvent.blur(played);
        expect(
            screen.queryByRole("list", { name: "How the plays ended" })
        ).not.toBeInTheDocument();
    });

    it("has nothing to open when nothing has been played", () => {
        render(
            <CirculationPlate
                byStatus={{ backlog: 2 }}
                byPlayedStatus={{}}
                logCount={2}
            />
        );
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
});
