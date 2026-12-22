import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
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

    it("keeps the whole site's trending above a narrowed list", async () => {
        server.use(
            http.get(`${API_BASE}/community/trending`, () =>
                HttpResponse.json([
                    {
                        id: 9,
                        title: "Best boss?",
                        subject: { kind: "topic", topic: "general" },
                        author: null,
                        createdAt: "2026-12-01T00:00:00Z",
                        lastActivityAt: "2026-12-01T00:00:00Z",
                        messageCount: 4,
                        contributorCount: 2,
                        contributors: [],
                        recentMessageCount: 4,
                        rank: 1,
                        activity: [0, 1, 3],
                    },
                ])
            )
        );
        open("/community?topic=retro&q=crt");

        const trending = await screen.findByText("Best boss?");
        expect(
            trending.compareDocumentPosition(await filter()) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });
});
