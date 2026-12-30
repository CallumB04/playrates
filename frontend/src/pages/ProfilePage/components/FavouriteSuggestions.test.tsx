import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import {
    buildGame,
    buildGameLog,
    buildProfile,
    buildShelfEntry,
} from "../../../test/msw/handlers";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import FavouriteGames from "./FavouriteGames";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../../contexts/AuthContext", () => ({ useAuth: () => auth }));
auth.user = buildProfile();
vi.mock("../../../components/game/useTileActions", () => ({
    useTileActions: () => ({ actionsFor: () => [] }),
}));

const API = "http://localhost:3000/api/v1";

describe("favourites nobody has chosen", () => {
    it("offers their highest rated, and keeps both of two quick taps", async () => {
        const saved: number[][] = [];
        const entry = (id: number, rating: number) =>
            buildShelfEntry([
                {
                    ...buildGameLog({ gameId: id, rating }),
                    game: buildGame({ id, title: `Game ${id}` }),
                },
            ]);
        server.use(
            http.get(`${API}/users/devuser/favourites`, () =>
                HttpResponse.json([])
            ),
            http.get(`${API}/me/shelf`, () =>
                HttpResponse.json({
                    data: [entry(1, 10), entry(2, 9), entry(3, 5)],
                    meta: { page: 1, limit: 6, total: 3 },
                })
            ),
            http.put(`${API}/me/favourites`, async ({ request }) => {
                const { gameIds } = (await request.json()) as {
                    gameIds: number[];
                };
                saved.push(gameIds);
                return HttpResponse.json(
                    gameIds.map((id) => ({
                        ...buildGame({ id, title: `Game ${id}` }),
                        ownerStatus: null,
                    }))
                );
            })
        );
        server.use(
            http.get(`${API}/me/game-logs/ids`, () =>
                HttpResponse.json({ data: [] })
            )
        );
        renderWithProviders(
            <FavouriteGames
                username="devuser"
                favourites={[]}
                playing={[]}
                recent={[buildGame({ id: 1, title: "Game 1" })]}
                onEdit={() => {}}
            />
        );
        const add = (n: number) => `Add Game ${n} to your favourites`;
        const first = await screen.findByRole("button", { name: add(1) });
        // Rated 5 isn't one they loved.
        expect(screen.queryByRole("button", { name: add(3) })).toBeNull();

        await userEvent.click(first);
        await userEvent.click(screen.getByRole("button", { name: add(2) }));
        await waitFor(() => expect(saved).toEqual([[1], [1, 2]]));
    });
});
