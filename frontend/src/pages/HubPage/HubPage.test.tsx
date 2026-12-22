import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { renderWithProviders } from "../../test/renderWithProviders";
import { server } from "../../test/msw/server";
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

    it("says so when the genres it needs didn't load, and isn't a missing page", async () => {
        let broken = true;
        server.use(
            http.get("http://localhost:3000/api/v1/genres", () =>
                broken
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json({
                          data: [{ slug: "puzzle", name: "Puzzle" }],
                      })
            )
        );
        renderWithProviders(
            <Routes>
                <Route
                    path="/games/genre/:slug"
                    element={<HubPage kind="genre" />}
                />
            </Routes>,
            { route: "/games/genre/puzzle" }
        );
        const again = await screen.findByRole("button", { name: "Try again" });
        broken = false;
        await userEvent.click(again);
        expect(
            await screen.findByRole("heading", { level: 1, name: /puzzle/i })
        ).toBeInTheDocument();
    });
});
