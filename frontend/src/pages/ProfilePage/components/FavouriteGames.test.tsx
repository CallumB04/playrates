import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { buildGame } from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import FavouriteGames from "./FavouriteGames";

const game = (id: number, title: string) => buildGame({ id, title });

describe("FavouriteGames", () => {
    it("links to each favourite, in their order", () => {
        renderWithProviders(
            <FavouriteGames
                username="marlowe"
                favourites={[
                    game(4, "Outer Wilds"),
                    game(5, "Hades"),
                    game(6, "Celeste"),
                ]}
                playing={[]}
                recent={[game(9, "Doom")]}
            />
        );
        expect(
            screen.getByRole("heading", { name: "Favourite games" })
        ).toBeInTheDocument();
        expect(
            screen.getAllByRole("link").map((a) => a.getAttribute("href"))
        ).toEqual(["/game/4", "/game/5", "/game/6"]);
        expect(screen.queryByRole("button")).toBeNull();
    });

    it("shows what they played last until they've chosen any", () => {
        renderWithProviders(
            <FavouriteGames
                username="marlowe"
                favourites={[]}
                playing={[]}
                recent={[game(9, "Doom")]}
            />
        );
        expect(
            screen.getByRole("heading", { name: "Recently played" })
        ).toBeInTheDocument();
        expect(screen.getByText("Doom")).toBeInTheDocument();
    });

    it("says nothing to a visitor with neither, and sends their owner to the library", () => {
        const { container, unmount } = renderWithProviders(
            <FavouriteGames
                username="marlowe"
                favourites={[]}
                playing={[]}
                recent={[]}
            />
        );
        expect(container).toBeEmptyDOMElement();
        unmount();

        renderWithProviders(
            <FavouriteGames
                username="marlowe"
                favourites={[]}
                playing={[]}
                recent={[]}
                onEdit={vi.fn()}
            />
        );
        expect(
            screen.getByRole("link", { name: "Browse the library" })
        ).toHaveAttribute("href", "/library");
    });

    it("keeps what they’re playing apart from what they’ve finished", () => {
        renderWithProviders(
            <FavouriteGames
                username="marlowe"
                favourites={[]}
                playing={[game(4, "Hades")]}
                recent={[game(9, "Doom")]}
            />
        );
        const names = screen
            .getAllByRole("heading", { level: 2 })
            .map((h) => h.textContent);
        expect(names).toEqual(["Currently playing", "Recently played"]);
    });
});
