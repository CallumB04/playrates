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
            <FavouriteGames username="marlowe" favourites={[]} recent={[]} />
        );
        expect(container).toBeEmptyDOMElement();
        unmount();

        renderWithProviders(
            <FavouriteGames
                username="marlowe"
                favourites={[]}
                recent={[]}
                onEdit={vi.fn()}
            />
        );
        expect(
            screen.getByRole("link", { name: "Browse the library" })
        ).toHaveAttribute("href", "/library");
    });
});
