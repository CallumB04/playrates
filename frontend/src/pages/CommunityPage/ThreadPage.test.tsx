import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import type { ThreadDetail } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import ThreadPage from "./ThreadPage";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));

beforeEach(() => {
    auth.user = null;
});
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn(), openLogin: vi.fn() }),
}));

const API = "http://localhost:3000/api/v1";

const detail: ThreadDetail = {
    thread: {
        id: 5,
        title: "Best boss?",
        subject: {
            kind: "game",
            game: {
                id: 1,
                title: "Elden Ring",
                slug: "elden-ring",
                coverUrl: null,
                artworkUrl: "https://example.test/elden-art.jpg",
                hasSexualContent: false,
            },
        },
        author: null,
        createdAt: "2026-11-01T00:00:00.000Z",
        lastActivityAt: "2026-11-12T00:00:00.000Z",
        messageCount: 1,
        contributorCount: 1,
        contributors: [],
        recentMessageCount: 0,
    },
    messages: [],
    canPost: true,
    canDeleteThread: false,
};

const land = (thread: ThreadDetail = detail) => {
    server.use(
        http.get(`${API}/community/threads/5`, () => HttpResponse.json(thread))
    );
    renderWithProviders(
        <Routes>
            <Route
                path="/community/thread/:threadId"
                element={<ThreadPage />}
            />
        </Routes>,
        { route: "/community/thread/5" }
    );
};

/** The backdrop is portalled into the body, behind the page. */
const art = () =>
    document.body.querySelector<HTMLImageElement>('img[src*="elden-art"]');

describe("ThreadPage", () => {
    it("puts the game's art behind a thread about it, as its page does", async () => {
        land();
        await screen.findByRole("heading", { name: "Best boss?" });
        expect(art()).not.toBeNull();
    });

    it("puts the logo's pattern behind the patch notes, and only those", async () => {
        const pattern = () => document.body.querySelector(".brand-ground");
        land();
        await screen.findByRole("heading", { name: "Best boss?" });
        expect(pattern()).toBeNull();
        cleanup();

        land({
            ...detail,
            thread: {
                ...detail.thread,
                title: "PlayRates patch notes",
                subject: { kind: "patch_notes" },
            },
        });
        await screen.findByRole("heading", { name: "PlayRates patch notes" });
        expect(pattern()).not.toBeNull();
    });

    it("offers no following to someone signed out", async () => {
        land();
        await screen.findByRole("heading", { name: "Best boss?" });
        expect(
            screen.queryByRole("switch", { name: "Follow this thread" })
        ).toBeNull();
    });

    it("follows and unfollows from the thread, going back if it fails", async () => {
        auth.user = { id: "me", username: "me" };
        const sent: unknown[] = [];
        let fail = false;
        server.use(
            http.put(
                `${API}/community/threads/5/follow`,
                async ({ request }) => {
                    sent.push(await request.json());
                    return fail
                        ? new HttpResponse(null, { status: 500 })
                        : HttpResponse.json({ following: true });
                }
            )
        );
        land({ ...detail, following: false });
        const toggle = await screen.findByRole("switch", {
            name: "Follow this thread",
        });
        expect(toggle).not.toBeChecked();

        await userEvent.click(toggle);
        expect(toggle).toBeChecked();
        expect(sent).toEqual([{ following: true }]);

        fail = true;
        await userEvent.click(toggle);
        await waitFor(() => expect(toggle).toBeChecked());
    });
});
