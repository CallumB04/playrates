import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { renderWithProviders } from "../../test/renderWithProviders";
import { server } from "../../test/msw/server";
import { buildGame } from "../../test/msw/handlers";
import HubPage from "./HubPage";

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: null }),
}));
// The tiles' actions are their own tests; here they need no log flow.
vi.mock("../../components/game/useTileActions", () => ({
    useTileActions: () => ({
        actionsFor: () => [],
        statusFor: () => null,
        logFor: () => undefined,
    }),
}));

beforeEach(() => {
    server.use(
        http.get("http://localhost:3000/api/v1/genres", () =>
            HttpResponse.json({ data: [] })
        )
    );
});

const at = (path: string) =>
    renderWithProviders(
        <Routes>
            <Route path="/games/best/:year" element={<HubPage kind="year" />} />
        </Routes>,
        { route: path }
    );

describe("HubPage", () => {
    it("heads a year's best with its words, and steps to the years beside", async () => {
        at("/games/best/2019");

        expect(
            await screen.findByRole("heading", {
                name: "The best games of 2019",
            })
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "← 2018" })).toHaveAttribute(
            "href",
            "/games/best/2018"
        );
    });

    it("shows the year's most played under its best, and names the best in the tab's description", async () => {
        at("/games/best/2019");

        expect(
            await screen.findByRole("heading", { name: "Most played in 2019" })
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(
                document.head
                    .querySelector('meta[name="description"]')
                    ?.getAttribute("content")
            ).toMatch(/^The best games of 2019, ranked: .+ and more/)
        );
        expect(document.title).toBe("Best games of 2019, ranked / PlayRates");
    });

    it("is the not-found page for a year it doesn't have", async () => {
        at("/games/best/1900");

        expect(
            await screen.findByRole("heading", { level: 1 })
        ).not.toHaveTextContent("1900");
    });

    it("says when its games didn't load, rather than that there are none", async () => {
        server.use(
            http.get(
                "http://localhost:3000/api/v1/games",
                () => new HttpResponse(null, { status: 500 })
            )
        );
        at("/games/best/2019");
        expect(
            await screen.findByText("These games didn’t load")
        ).toBeInTheDocument();
        expect(screen.queryByText("Nothing here yet")).toBeNull();
    });

    it("says so when the platforms it needs didn't load, and isn't a missing page", async () => {
        let broken = true;
        server.use(
            http.get("http://localhost:3000/api/v1/platforms", () =>
                broken
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json({
                          data: [{ slug: "xbox", displayName: "Xbox" }],
                      })
            )
        );
        renderWithProviders(
            <Routes>
                <Route
                    path="/games/platform/:slug"
                    element={<HubPage kind="platform" />}
                />
            </Routes>,
            { route: "/games/platform/xbox" }
        );
        const again = await screen.findByRole("button", { name: "Try again" });
        broken = false;
        await userEvent.click(again);
        expect(
            await screen.findByRole("heading", { level: 1, name: /xbox/i })
        ).toBeInTheDocument();
    });

    it("lays what's coming out by month, a long month opening on a few rows", async () => {
        const out = (id: number, releaseDate: string, extra: object = {}) =>
            buildGame({
                id,
                title: `Game ${id}`,
                releaseDate,
                releasePrecision: "day",
                ...extra,
            });
        const games = [
            ...Array.from({ length: 16 }, (_, i) => out(i + 1, "2027-01-14")),
            out(20, "2027-02-02"),
            out(21, "2027-12-31", { releasePrecision: "year" }),
        ];
        server.use(
            http.get("http://localhost:3000/api/v1/games", ({ request }) => {
                const page = Number(
                    new URL(request.url).searchParams.get("page")
                );
                return HttpResponse.json({
                    data: page === 2 ? [out(30, "2027-03-03")] : games,
                    meta: { page, limit: 100, total: 101, totalPages: 2 },
                });
            })
        );
        window.innerWidth = 1280;
        renderWithProviders(<HubPage kind="upcoming" />, {
            route: "/games/upcoming",
        });

        const january = await screen.findByRole("region", { name: /January/ });
        const covers = () =>
            within(january).getAllByRole("link", { name: /Game/ }).length;
        expect(covers()).toBe(14);
        await userEvent.click(
            within(january).getByRole("button", { name: "Show 2 more" })
        );
        expect(covers()).toBe(16);
        expect(
            within(
                screen.getByRole("region", { name: "No release date yet" })
            ).getByRole("link", { name: /Game 21/ })
        ).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole("button", { name: "Show later games" })
        );
        expect(
            await screen.findByRole("region", { name: /March/ })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Show later games" })
        ).toBeNull();
    });
});
