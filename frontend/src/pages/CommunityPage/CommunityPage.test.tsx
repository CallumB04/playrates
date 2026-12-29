import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router-dom";
import { renderWithProviders } from "../../test/renderWithProviders";
import { API_BASE } from "../../test/msw/handlers";
import { server } from "../../test/msw/server";
import CommunityPage from "./CommunityPage";

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: null, isLoading: false }),
}));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn(), openLogin: vi.fn() }),
}));

/** The topic each request for the list asked for, null for all of them. */
let asked: (string | null)[] = [];

beforeEach(() => {
    asked = [];
    server.use(
        http.get(`${API_BASE}/community/threads`, ({ request }) => {
            asked.push(new URL(request.url).searchParams.get("topic"));
            return HttpResponse.json({
                data: [],
                meta: { page: 1, limit: 20, total: 0 },
            });
        })
    );
});

const Address = () => {
    const { pathname, search } = useLocation();
    return <output>{pathname + search}</output>;
};

const open = (route: string) =>
    renderWithProviders(
        <>
            <Address />
            <Routes>
                <Route path="/community" element={<CommunityPage />} />
                <Route
                    path="/community/topic/:topic"
                    element={<CommunityPage />}
                />
            </Routes>
        </>,
        { route }
    );

const trend = (id: number, rank: number, title: string) => ({
    id,
    title,
    subject: { kind: "topic", topic: "general" },
    author: null,
    createdAt: "2026-12-01T00:00:00Z",
    lastActivityAt: "2026-12-01T00:00:00Z",
    messageCount: 4,
    contributorCount: 2,
    contributors: [],
    recentMessageCount: 4,
    rank,
    activity: [0, 1, 3],
});

const trendingIs = (threads: ReturnType<typeof trend>[]) =>
    server.use(
        http.get(`${API_BASE}/community/trending`, () =>
            HttpResponse.json(threads)
        )
    );

const filter = () => screen.findByRole("button", { name: /Category/ });

describe("CommunityPage", () => {
    it("starts on every thread", async () => {
        open("/community");

        expect(await filter()).toHaveTextContent("All");
        await waitFor(() => expect(asked).toEqual([null]));
    });

    it("narrows to a category and back to all, in the same place", async () => {
        const user = userEvent.setup();
        open("/community?sort=new&page=3");

        await user.click(await filter());
        expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(
            [
                "All",
                "Games",
                "General",
                "Retro and collecting",
                "Looking for group",
            ]
        );
        await user.click(screen.getByRole("option", { name: "Games" }));
        expect(
            screen.getByText("/community?sort=new&topic=games")
        ).toBeInTheDocument();
        await waitFor(() => expect(asked.at(-1)).toBe("games"));

        await user.click(await filter());
        await user.click(screen.getByRole("option", { name: "All" }));
        expect(screen.getByText("/community?sort=new")).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { level: 1, name: "Community" })
        ).toBeInTheDocument();
    });

    it("opens a category's own address with the filter set, and All leaves it", async () => {
        const user = userEvent.setup();
        open("/community/topic/retro");

        expect(await filter()).toHaveTextContent("Retro and collecting");
        await waitFor(() => expect(asked).toEqual(["retro"]));

        await user.click(await filter());
        await user.click(screen.getByRole("option", { name: "All" }));
        expect(screen.getByText("/community")).toBeInTheDocument();
    });

    it("puts the busiest thread at the top by its place, with the others a press away", async () => {
        const user = userEvent.setup();
        trendingIs([
            trend(9, 1, "Best boss?"),
            trend(10, 2, "Worst boss?"),
            trend(11, 3, "Oldest boss?"),
        ]);
        open("/community");

        const top = await screen.findByRole("region", { name: "Trending" });
        expect(
            within(top).getByRole("link", { name: "Best boss?" })
        ).toHaveAttribute("href", "/community/thread/9");
        expect(
            within(top).getByRole("button", { name: /#1 trending/ })
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            within(top).getByRole("heading", { name: "Trending posts" })
        ).toBeInTheDocument();
        expect(within(top).getByText("#2")).toBeInTheDocument();

        await user.click(
            within(top).getByRole("button", {
                name: "#3 trending: Oldest boss?",
            })
        );
        expect(
            within(top).getByRole("link", { name: "Oldest boss?" })
        ).toBeInTheDocument();
        expect(
            within(top).getByRole("link", { name: "View thread" })
        ).toHaveAttribute("href", "/community/thread/11");
    });

    it("has nothing to switch between when one thread is trending, and no top at all for none", async () => {
        trendingIs([trend(9, 1, "Best boss?")]);
        const { unmount } = open("/community");
        const top = await screen.findByRole("region", { name: "Trending" });
        expect(within(top).getByText("#1 trending")).toBeInTheDocument();
        expect(within(top).queryByRole("button")).toBeNull();
        unmount();

        trendingIs([]);
        open("/community");
        await filter();
        await waitFor(() =>
            expect(
                screen.queryByRole("region", { name: "Trending" })
            ).toBeNull()
        );
    });

    it("shows each thread with who started it and how it begins", async () => {
        server.use(
            http.get(`${API_BASE}/community/threads`, () =>
                HttpResponse.json({
                    data: [
                        {
                            ...trend(12, 1, "Which co-op game?"),
                            author: {
                                username: "mossgarden",
                                avatarUrl: null,
                                accent: "indigo",
                            },
                            excerpt: "Two of us, one sofa.",
                        },
                    ],
                    meta: { page: 1, limit: 20, total: 1 },
                })
            )
        );
        open("/community");

        const row = await screen.findByRole("article");
        expect(row).toHaveTextContent("mossgarden");
        expect(row).toHaveTextContent("Two of us, one sofa.");
        expect(within(row).getByRole("link")).toHaveAttribute(
            "href",
            "/community/thread/12"
        );
    });

    it("keeps the whole site's trending above a narrowed list", async () => {
        trendingIs([trend(9, 1, "Best boss?")]);
        open("/community?topic=retro&q=crt");

        const trending = await screen.findByText("Best boss?");
        expect(
            trending.compareDocumentPosition(await filter()) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });
});
