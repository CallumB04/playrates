import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import {
    useLocation,
    useNavigate,
    type NavigateFunction,
} from "react-router-dom";
import { http, HttpResponse } from "msw";
import type { MyProfile } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import { buildGame, buildProfile } from "../../test/msw/handlers";
import LibraryPage from "./LibraryPage";

let user: MyProfile | null = null;
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ user }) }));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn(), openLogin: vi.fn() }),
}));
// The tiles' actions are their own tests; here they need no log flow.
vi.mock("../../components/game/useTileActions", () => ({
    useTileActions: () => ({
        actionsFor: () => [],
        statusFor: () => null,
        logFor: () => undefined,
    }),
}));

const API = "http://localhost:3000/api/v1";
const page = (data: ReturnType<typeof buildGame>[]) => ({
    data,
    meta: { page: 1, limit: 24, total: data.length },
});
const silksong = buildGame({ id: 77, title: "Hollow Knight: Silksong" });

/* The catalogue only holds what someone has already searched for; the
   masthead's search reached past it, the library's never did. */
describe("LibraryPage search past the catalogue", () => {
    beforeEach(() => {
        user = buildProfile();
        server.use(
            http.get(`${API}/genres`, () => HttpResponse.json({ data: [] }))
        );
    });

    it("finds a game the catalogue lacked and shows it in the grid", async () => {
        let imported = false;
        const searched = vi.fn();
        server.use(
            http.get(`${API}/games`, () =>
                HttpResponse.json(page(imported ? [silksong] : []))
            ),
            http.get(`${API}/games/search`, ({ request }) => {
                searched(new URL(request.url).searchParams.get("q"));
                imported = true;
                return HttpResponse.json(page([silksong]));
            })
        );
        renderWithProviders(<LibraryPage />, { route: "/library?q=silksong" });

        expect(
            await screen.findByText("Hollow Knight: Silksong")
        ).toBeInTheDocument();
        expect(searched).toHaveBeenCalledWith("silksong");
    });

    it("says nothing matched when the wider catalogue has nothing either", async () => {
        server.use(
            http.get(`${API}/games`, () => HttpResponse.json(page([]))),
            http.get(`${API}/games/search`, () => HttpResponse.json(page([])))
        );
        renderWithProviders(<LibraryPage />, { route: "/library?q=zzqx" });

        expect(
            await screen.findByText("No titles match those filters")
        ).toBeInTheDocument();
        // A dead end no longer: the game can be asked for.
        expect(
            screen.getByRole("button", { name: "Ask for it" })
        ).toBeInTheDocument();
    });

    /* A near miss isn't the game meant: say so, and still look further,
       since the catalogue may not have it yet. */
    it("shows the closest titles for a near miss, and still looks further", async () => {
        const searched = vi.fn();
        const witcher = buildGame({ id: 5, title: "The Witcher 3: Wild Hunt" });
        server.use(
            http.get(`${API}/games`, () =>
                HttpResponse.json({
                    data: [witcher],
                    meta: { page: 1, limit: 24, total: 1, approximate: true },
                })
            ),
            http.get(`${API}/games/search`, ({ request }) => {
                searched(new URL(request.url).searchParams.get("q"));
                return HttpResponse.json(page([witcher]));
            })
        );
        renderWithProviders(<LibraryPage />, { route: "/library?q=witchr" });

        expect(
            await screen.findByText("The Witcher 3: Wild Hunt")
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Nothing is called “witchr”, so these are the closest titles."
            )
        ).toBeInTheDocument();
        await vi.waitFor(() => expect(searched).toHaveBeenCalledWith("witchr"));
    });

    /* The endpoint is behind a session, as the masthead's typeahead is. */
    it("does not reach past the catalogue for someone signed out", async () => {
        user = null;
        const searched = vi.fn();
        server.use(
            http.get(`${API}/games`, () => HttpResponse.json(page([]))),
            http.get(`${API}/games/search`, () => {
                searched();
                return HttpResponse.json(page([]));
            })
        );
        renderWithProviders(<LibraryPage />, { route: "/library?q=silksong" });

        expect(
            await screen.findByText("No titles match those filters")
        ).toBeInTheDocument();
        expect(searched).not.toHaveBeenCalled();
    });
});

/* The masthead's search navigates to /library?q= while the library is
   already open, so the page stays mounted and only the URL changes. */
describe("LibraryPage search from the masthead", () => {
    let navigate: NavigateFunction;
    let search = "";
    const Masthead = () => {
        navigate = useNavigate();
        search = useLocation().search;
        return null;
    };

    beforeEach(() => {
        user = null;
        server.use(
            http.get(`${API}/genres`, () => HttpResponse.json({ data: [] }))
        );
    });

    it("takes a new term from the URL rather than writing the old one back", async () => {
        const searched = vi.fn();
        server.use(
            http.get(`${API}/games`, ({ request }) => {
                searched(new URL(request.url).searchParams.get("search"));
                return HttpResponse.json(page([]));
            })
        );
        renderWithProviders(
            <>
                <Masthead />
                <LibraryPage />
            </>,
            { route: "/library?q=zelda" }
        );
        const box = await screen.findByPlaceholderText("Search titles");
        expect(box).toHaveValue("zelda");

        act(() => navigate("/library?q=mario"));

        await vi.waitFor(() => expect(box).toHaveValue("mario"));
        // Past the debounce: the old term must not come back.
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(search).toBe("?q=mario");
        expect(box).toHaveValue("mario");
        expect(searched).toHaveBeenLastCalledWith("mario");
    });
});

/* An old link, or a total a few minutes behind, can ask for a page past the
   end. The server says where the end is; the page goes there. */
describe("LibraryPage past the last page", () => {
    beforeEach(() => {
        user = null;
        server.use(
            http.get(`${API}/genres`, () => HttpResponse.json({ data: [] }))
        );
    });

    it("moves to the last page rather than showing nothing", async () => {
        const asked: (string | null)[] = [];
        const last = buildGame({ id: 9, title: "Zork" });
        server.use(
            http.get(`${API}/games`, ({ request }) => {
                const n = new URL(request.url).searchParams.get("page");
                asked.push(n);
                return HttpResponse.json({
                    data: n === "2" ? [last] : [],
                    meta: { page: Number(n), limit: 21, total: 30 },
                });
            })
        );
        renderWithProviders(<LibraryPage />, { route: "/library?page=50" });

        expect(await screen.findByText("Zork")).toBeInTheDocument();
        expect(asked).toContain("2");
        expect(
            screen.queryByText("No titles match those filters")
        ).not.toBeInTheDocument();
    });

    it("says when the library didn't load, rather than that nothing matched", async () => {
        server.use(
            http.get(
                `${API}/games`,
                () => new HttpResponse(null, { status: 500 })
            )
        );
        renderWithProviders(<LibraryPage />, { route: "/library" });
        expect(
            await screen.findByText("These games didn’t load")
        ).toBeInTheDocument();
        expect(screen.queryByText("No titles match those filters")).toBeNull();
    });

    it("keeps the games it has when refreshing them fails", async () => {
        let broken = false;
        server.use(
            http.get(`${API}/games`, () =>
                broken
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json(page([silksong]))
            )
        );
        const { queryClient } = renderWithProviders(<LibraryPage />, {
            route: "/library",
        });
        await screen.findByText("Hollow Knight: Silksong");
        broken = true;
        await act(() => queryClient.invalidateQueries());
        expect(
            queryClient
                .getQueryCache()
                .findAll({ queryKey: ["games"] })
                .some((q) => q.state.status === "error")
        ).toBe(true);
        expect(screen.getByText("Hollow Knight: Silksong")).toBeInTheDocument();
        expect(screen.queryByText("These games didn’t load")).toBeNull();
    });
});
