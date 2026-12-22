import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { NewMember, SharedPlayer, TasteMatch } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { buildProfile } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import PeoplePage from "./PeoplePage";

const me = buildProfile();
vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: me, isLoading: false }),
}));

vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn() }),
}));

const API = "http://localhost:3000/api/v1";

const ana = buildProfile({ id: "b", username: "ana" });
const match: TasteMatch = {
    user: {
        id: ana.id,
        username: ana.username,
        avatarUrl: null,
        accent: ana.accent,
        bio: "",
        online: false,
    },
    shared: 9,
    agreement: 87,
};

const quiet = () =>
    server.use(
        http.get(`${API}/me/friends/shared`, () =>
            HttpResponse.json({ data: [] })
        ),
        http.get(`${API}/me/friends/new`, () => HttpResponse.json({ data: [] }))
    );

describe("PeoplePage", () => {
    it("shows who rates like you, then who has the name you search for", async () => {
        quiet();
        server.use(
            http.get(`${API}/me/friends/matches`, () =>
                HttpResponse.json({ data: [match] })
            ),
            http.get(`${API}/profiles`, ({ request }) =>
                HttpResponse.json({
                    data:
                        new URL(request.url).searchParams.get("search") === "cy"
                            ? [buildProfile({ id: "c", username: "cyrus" })]
                            : [],
                    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
                })
            )
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });

        expect(await screen.findByText("ana")).toBeInTheDocument();
        expect(screen.getByText("87% alike over 9 games")).toBeInTheDocument();

        await userEvent.type(screen.getByRole("searchbox"), "cy");
        expect(await screen.findByText("cyrus")).toBeInTheDocument();
        expect(screen.queryByText("ana")).toBeNull();
    });

    it("says what to do when there are no matches yet", async () => {
        quiet();
        server.use(
            http.get(`${API}/me/friends/matches`, () =>
                HttpResponse.json({ data: [] })
            )
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });
        expect(
            await screen.findByText(/Rate a few more games/)
        ).toBeInTheDocument();
    });

    it("fills a newcomer's first day with who plays the same games and who just joined", async () => {
        const shared: SharedPlayer = {
            user: { ...match.user, id: "s", username: "samegames" },
            shared: 2,
            games: [
                { id: 1, title: "Hades", coverUrl: "https://x.test/1.jpg" },
                { id: 2, title: "Uncovered", coverUrl: null },
            ],
        };
        const fresh: NewMember = {
            user: { ...match.user, id: "n", username: "justjoined" },
            joinedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
        };
        server.use(
            http.get(`${API}/me/friends/shared`, () =>
                HttpResponse.json({ data: [shared] })
            ),
            http.get(`${API}/me/friends/new`, () =>
                HttpResponse.json({ data: [fresh] })
            ),
            http.get(`${API}/me/friends/matches`, () =>
                HttpResponse.json({ data: [] })
            )
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });

        expect(await screen.findByText("samegames")).toBeInTheDocument();
        expect(screen.getByText("2 games in common")).toBeInTheDocument();
        // The games you share, by their covers, all one link to them.
        const card = screen.getByRole("link", { name: /samegames/ });
        expect(card).toHaveAttribute("href", "/user/samegames");
        expect(
            within(card).getByRole("img", { name: "Hades" })
        ).toBeInTheDocument();
        expect(card).not.toHaveTextContent("Uncovered");
        expect(await screen.findByText("justjoined")).toBeInTheDocument();
        expect(screen.getByText("Joined 2 days ago")).toBeInTheDocument();
    });

    it("says how many letters a search needs, and searches nothing until then", async () => {
        quiet();
        server.use(
            http.get(`${API}/me/friends/matches`, () =>
                HttpResponse.json({ data: [] })
            )
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });
        await userEvent.type(screen.getByRole("searchbox"), "c");
        expect(screen.getByRole("searchbox")).toHaveAccessibleDescription(
            "Type two letters or more to search."
        );
    });

    it("says when people didn't load, rather than that there's nobody", async () => {
        const down = () => new HttpResponse(null, { status: 500 });
        server.use(
            http.get(`${API}/me/friends/shared`, down),
            http.get(`${API}/me/friends/new`, down),
            http.get(`${API}/me/friends/matches`, down),
            http.get(`${API}/profiles`, down)
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });
        await waitFor(() =>
            expect(screen.getAllByText("This didn’t load")).toHaveLength(3)
        );
        expect(screen.queryByText(/Nobody/)).toBeNull();

        await userEvent.type(screen.getByRole("searchbox"), "cy");
        await waitFor(() =>
            expect(screen.getAllByText("This didn’t load")).toHaveLength(1)
        );
    });
});
