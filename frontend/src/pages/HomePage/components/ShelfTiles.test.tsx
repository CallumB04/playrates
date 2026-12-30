import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "../../../test/msw/server";
import { buildProfile } from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import ShelfTiles from "./ShelfTiles";

vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

describe("ShelfTiles", () => {
    it("leads to each shelf not already above it, with how many are on it", () => {
        server.use(
            http.get("http://localhost:3000/api/v1/me/shelf", () =>
                HttpResponse.json({
                    data: [],
                    meta: { page: 1, limit: 3, total: 0 },
                })
            )
        );
        renderWithProviders(
            <ShelfTiles
                username="kai"
                shelves={{ played: 1204, playing: 3, backlog: 12 }}
            />
        );
        expect(
            screen.getAllByRole("link").map((l) => l.getAttribute("aria-label"))
        ).toEqual([
            "Played 1,204",
            "Backlog 12",
            "Wishlist: Save the games you want",
        ]);
        // An empty shelf offers something to do, not a nought.
        expect(screen.queryByText("0")).not.toBeInTheDocument();
        expect(
            screen
                .getByRole("link", { name: "Backlog 12" })
                .getAttribute("href")
        ).toMatch(/^\/user\/kai\/games.*backlog/);
    });

    it("asks for the most hyped of the backlog and the wishlist in their own order", async () => {
        const asked = new Set<string>();
        server.use(
            http.get("http://localhost:3000/api/v1/me/shelf", ({ request }) => {
                const query = new URL(request.url).searchParams;
                asked.add(`${query.get("status")}:${query.get("sort")}`);
                return HttpResponse.json({
                    data: [],
                    meta: { page: 1, limit: 8, total: 0 },
                });
            }),
            http.get("http://localhost:3000/api/v1/users/kai/wishlist", () => {
                asked.add("wishlist:own order");
                return HttpResponse.json({
                    data: [],
                    total: 0,
                    consoles: [],
                    genres: [],
                });
            })
        );
        renderWithProviders(
            <ShelfTiles
                username="kai"
                shelves={{ played: 2, backlog: 2, wishlist: 2 }}
            />
        );
        // Played comes best rated first unasked.
        await waitFor(() =>
            expect([...asked].sort()).toEqual([
                "backlog:hype",
                "played:null",
                "wishlist:own order",
            ])
        );
    });
});
