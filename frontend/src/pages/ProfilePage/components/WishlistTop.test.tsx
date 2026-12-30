import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import type { WishlistPage } from "@playrates/shared";
import {
    buildGame,
    buildGameLog,
    buildShelfEntry,
} from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import WishlistTop from "./WishlistTop";

const wishlist = (ids: number[], adult: number[] = []): WishlistPage => ({
    data: ids.map((id, i) => ({
        ...buildShelfEntry([
            {
                ...buildGameLog({ id, gameId: id, status: "wishlist" }),
                game: buildGame({ id, title: `Game ${id}` }),
            },
        ]),
        ...(adult.includes(id) ? { game: null, hidden: true } : {}),
        rank: i + 1,
        consoles: [null],
    })),
    total: ids.length,
    consoles: [],
});

const games = () =>
    screen
        .getAllByRole("link")
        .map((a) => a.getAttribute("href"))
        .filter((href) => href?.startsWith("/game/"));

describe("WishlistTop", () => {
    it("shows the first six in order, and the way to the rest", () => {
        renderWithProviders(
            <WishlistTop
                username="devuser"
                isOwner={false}
                wishlist={wishlist([7, 3, 9, 1, 4, 2, 8])}
            />
        );
        expect(
            screen.getByRole("link", { name: "See all 7 on their wishlist" })
        ).toHaveAttribute("href", "/user/devuser/games?type=wishlist");
        expect(games()).toEqual([7, 3, 9, 1, 4, 2].map((id) => `/game/${id}`));
    });

    it("keeps a hidden adult game's place, with nothing of it and no link", () => {
        renderWithProviders(
            <WishlistTop
                username="devuser"
                isOwner={false}
                wishlist={wishlist([7, 3, 5], [3])}
            />
        );
        expect(screen.getByText("Adult game")).toBeInTheDocument();
        expect(screen.queryByText("Game 3")).toBeNull();
        expect(games()).toEqual(["/game/7", "/game/5"]);
    });
});
