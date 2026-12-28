import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type {
    MyProfile,
    PeopleLikeYou,
    PersonLikeYou,
} from "@playrates/shared";
import { server } from "../../test/msw/server";
import { buildGame, buildProfile } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import PeoplePage from "./PeoplePage";

let me: MyProfile | null = buildProfile();
vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: me, isLoading: false }),
}));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn() }),
}));
const openLog = vi.fn();
vi.mock("../../components/gamelog/useLogFlow", () => ({
    useLogFlow: () => ({ open: openLog, view: vi.fn() }),
}));

const API = "http://localhost:3000/api/v1";

const person = (
    username: string,
    agreement: number | null,
    over: Partial<PersonLikeYou> = {}
): PersonLikeYou => ({
    user: {
        id: username,
        username,
        avatarUrl: null,
        accent: "indigo",
        bio: "",
        online: false,
    },
    shared: 3,
    agreement,
    games: [{ id: 1, title: "Hades", coverUrl: "https://x.test/1.jpg" }],
    art: null,
    ...over,
});
const newcomer = (username: string) => ({
    user: person(username, null).user,
    joinedAt: "2026-12-27T00:00:00Z",
});

const answer = (body: Partial<PeopleLikeYou>) =>
    server.use(
        http.get(`${API}/me/friends/people`, () =>
            HttpResponse.json({ people: [], newMembers: [], ...body })
        )
    );
/** Your played games, by title and rating. */
const shelf = (games: [string, number | null][]) =>
    server.use(
        http.get(`${API}/me/shelf`, () =>
            HttpResponse.json({
                data: games.map(([title, rating], i) => ({
                    gameId: i + 1,
                    game: buildGame({ id: i + 1, title }),
                    logs: [],
                    rollup: { rating },
                })),
                meta: { page: 1, limit: 24, total: games.length },
            })
        )
    );

describe("PeoplePage", () => {
    beforeEach(() => {
        me = buildProfile();
        openLog.mockClear();
        shelf([]);
        server.use(
            http.get(`${API}/me/friends`, () => HttpResponse.json({ data: [] }))
        );
    });

    it("puts the closest match at the top, and the rest under it", async () => {
        answer({
            people: [person("ana", 94), person("bo", 88), person("cy", null)],
        });
        renderWithProviders(<PeoplePage />, { route: "/people" });

        const top = await screen.findByRole("region", { name: "ana" });
        expect(top).toHaveTextContent("94% match");
        expect(
            within(top).getByRole("link", { name: "Hades" })
        ).toHaveAttribute("href", "/game/1");
        expect(
            screen.getByRole("heading", { name: "More like you" })
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /bo/ })).toHaveTextContent(
            "88% match"
        );
        expect(screen.getByRole("link", { name: /cy/ })).toHaveTextContent(
            "3 shared games"
        );
    });

    it("sends a request, and keeps them there once it's sent", async () => {
        const asked = vi.fn();
        let sent = false;
        server.use(
            http.get(`${API}/me/friends/people`, () =>
                HttpResponse.json({
                    people: sent ? [person("bo", 88)] : [person("ana", 94)],
                    newMembers: [],
                })
            ),
            http.post(`${API}/me/friends/requests`, async ({ request }) => {
                asked(await request.json());
                sent = true;
                return HttpResponse.json({}, { status: 201 });
            })
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });
        const button = (
            await screen.findAllByRole("button", {
                name: "Add friend",
            })
        )[0]!;
        await userEvent.click(button);
        await waitFor(() =>
            expect(asked).toHaveBeenCalledWith({ userId: "ana" })
        );
        expect(
            (await screen.findAllByRole("button", { name: "Request sent" }))[0]
        ).toBeDisabled();
        expect(screen.getByRole("region", { name: "ana" })).toBeInTheDocument();
    });

    /* Sharing a game isn't rating alike, and nobody is said to. */
    it("never calls someone a match who isn't one", async () => {
        answer({ people: [person("samegames", null)] });
        renderWithProviders(<PeoplePage />, { route: "/people" });
        expect(
            await screen.findByRole("heading", { name: "Plays what you play" })
        ).toBeInTheDocument();
        expect(screen.queryByText(/% match/)).toBeNull();
        expect(screen.queryByRole("button", { name: "Add friend" })).toBeNull();
    });

    it("offers someone with nobody yet their own games to rate", async () => {
        answer({});
        shelf([
            ["Hades", 9],
            ["Celeste", null],
        ]);
        renderWithProviders(<PeoplePage />, { route: "/people" });
        expect(
            await screen.findByText(
                "Rate three games to see who rates like you"
            )
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Hades" })).toBeInTheDocument();
        // One slot left, for a game they haven't logged.
        expect(
            screen.getAllByRole("link", { name: "Find a game you’ve played" })
        ).toHaveLength(1);
        await userEvent.click(
            screen.getByRole("button", { name: "Rate Celeste" })
        );
        expect(openLog).toHaveBeenCalledWith(2);
    });

    it("says so when they've rated plenty and nobody agrees", async () => {
        answer({});
        shelf([
            ["Hades", 9],
            ["Celeste", 8],
            ["Fez", 7],
        ]);
        renderWithProviders(<PeoplePage />, { route: "/people" });
        expect(
            await screen.findByText(/Nobody rates like you yet/)
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Browse the library" })
        ).toBeInTheDocument();
    });

    it("shows who's new once each, and nothing when nobody is", async () => {
        answer({
            people: [person("ana", 94)],
            newMembers: [newcomer("ana"), newcomer("fresh")],
        });
        const { unmount } = renderWithProviders(<PeoplePage />, {
            route: "/people",
        });
        const heading = await screen.findByRole("heading", {
            name: "New this week",
        });
        const section = heading.closest("section")!;
        expect(within(section).getAllByRole("link")).toHaveLength(1);
        expect(within(section).getByText("fresh")).toBeInTheDocument();
        unmount();

        answer({ people: [person("ana", 94)] });
        renderWithProviders(<PeoplePage />, { route: "/people" });
        await screen.findByRole("region", { name: "ana" });
        expect(screen.queryByText("New this week")).toBeNull();
    });

    it("shows a few and the rest when asked", async () => {
        answer({
            people: Array.from({ length: 9 }, (_, i) =>
                person(`p${i}`, 95 - i)
            ),
        });
        renderWithProviders(<PeoplePage />, { route: "/people" });
        await userEvent.click(
            await screen.findByRole("button", { name: "Show more" })
        );
        expect(screen.getByText("p8")).toBeInTheDocument();
    });

    it("keeps the search field, and the word in it, as results take over", async () => {
        answer({ people: [person("ana", 94)] });
        server.use(
            http.get(`${API}/profiles`, () =>
                HttpResponse.json({
                    data: [buildProfile({ id: "c", username: "cyrus" })],
                    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
                })
            )
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });
        await screen.findByRole("region", { name: "ana" });
        const box = screen.getByRole("searchbox");
        await userEvent.type(box, "c");
        expect(box).toHaveAccessibleDescription(
            "Type two letters or more to search."
        );
        await userEvent.type(box, "y");
        expect(await screen.findByText("cyrus")).toBeInTheDocument();
        expect(screen.queryByText("ana")).toBeNull();
        expect(box).toHaveFocus();
        expect(box).toHaveValue("cy");
    });

    it("says when people didn't load, rather than that there's nobody", async () => {
        const down = () => new HttpResponse(null, { status: 500 });
        server.use(
            http.get(`${API}/me/friends/people`, down),
            http.get(`${API}/profiles`, down)
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });
        expect(await screen.findByText("This didn’t load")).toBeInTheDocument();
        expect(screen.queryByText(/Nobody/)).toBeNull();
    });

    it("asks a visitor to join, and asks the server for nobody", async () => {
        me = null;
        const asked = vi.fn();
        server.use(
            http.get(`${API}/me/friends/people`, () => {
                asked();
                return new HttpResponse(null, { status: 401 });
            })
        );
        renderWithProviders(<PeoplePage />, { route: "/people" });
        expect(
            screen.getByRole("button", { name: "Join PlayRates" })
        ).toBeInTheDocument();
        expect(asked).not.toHaveBeenCalled();
    });
});
