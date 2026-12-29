import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import { buildGame } from "../../test/msw/handlers";
import GenrePage from "./GenrePage";

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: null }),
}));
vi.mock("../../components/game/useTileActions", () => ({
    useTileActions: () => ({
        actionsFor: () => [],
        statusFor: () => null,
        logFor: () => undefined,
    }),
}));

const API = "http://localhost:3000/api/v1";
const asked = vi.fn();
let location = "";
const Where = () => {
    const { pathname, search } = useLocation();
    location = pathname + search;
    return null;
};
const open = (route: string) =>
    renderWithProviders(
        <>
            <Where />
            <Routes>
                <Route path="/games/genre/:slug" element={<GenrePage />} />
            </Routes>
        </>,
        { route }
    );

describe("GenrePage", () => {
    beforeEach(() => {
        asked.mockClear();
        server.use(
            http.get(`${API}/genres`, () =>
                HttpResponse.json({
                    data: [
                        { slug: "racing", name: "Racing" },
                        {
                            slug: "role-playing-rpg",
                            name: "Role-playing (RPG)",
                        },
                        { slug: "brand-new", name: "Brand New" },
                    ],
                })
            ),
            http.get(`${API}/games`, ({ request }) => {
                asked(new URL(request.url).searchParams);
                const data = [buildGame({ id: 1, title: "Forza Horizon 5" })];
                return HttpResponse.json({
                    data,
                    meta: { page: 1, limit: 24, total: 1 },
                });
            })
        );
    });

    it("lists one genre under its name, a step below the library", async () => {
        open("/games/genre/racing");
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Racing games",
            })
        ).toBeInTheDocument();
        expect(await screen.findByText("Forza Horizon 5")).toBeInTheDocument();
        for (const [params] of asked.mock.calls)
            expect(params.get("genre")).toBe("racing");

        const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
        expect(
            within(trail).getAllByRole("link", { name: "Library" })[0]
        ).toHaveAttribute("href", "/library");
        expect(within(trail).getByText("Racing games")).toBeInTheDocument();
        expect(screen.queryByText("Genres")).toBeNull();
        await waitFor(() =>
            expect(document.title).toBe("Racing games / PlayRates")
        );
    });

    it("keeps to its genre while its other filters come and go", async () => {
        open("/games/genre/racing?sort=title");
        await screen.findByText("Forza Horizon 5");
        await userEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(location).toBe("/games/genre/racing");
        expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
        expect(
            screen.getByRole("heading", { level: 1, name: "Racing games" })
        ).toBeInTheDocument();
    });

    it.each([
        ["role-playing-rpg", "Role-playing games"],
        ["brand-new", "Brand New games"],
    ])("calls %s what people do", async (slug, name) => {
        open(`/games/genre/${slug}`);
        expect(
            await screen.findByRole("heading", { level: 1, name })
        ).toBeInTheDocument();
    });

    it("is a missing page for a genre there isn't", async () => {
        open("/games/genre/nope");
        await waitFor(() => expect(document.title).toMatch(/not found/i));
        expect(screen.queryByRole("searchbox")).toBeNull();
    });

    it("says so when a genre it can't name yet didn't load", async () => {
        let broken = true;
        server.use(
            http.get(`${API}/genres`, () =>
                broken
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json({
                          data: [{ slug: "brand-new", name: "Brand New" }],
                      })
            )
        );
        open("/games/genre/brand-new");
        const again = await screen.findByRole("button", { name: "Try again" });
        broken = false;
        await userEvent.click(again);
        expect(
            await screen.findByRole("heading", { level: 1, name: /brand new/i })
        ).toBeInTheDocument();
    });
});
