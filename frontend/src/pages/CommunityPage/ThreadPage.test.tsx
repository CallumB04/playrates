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

/* jsdom can't type into Tiptap, so writing is one press here. */
vi.mock("../../components/community/LazyRichTextEditor", () => ({
    default: ({ onChange }: { onChange: (doc: unknown) => void }) => (
        <button
            onClick={() =>
                onChange({
                    type: "doc",
                    content: [
                        {
                            type: "paragraph",
                            content: [{ type: "text", text: "Malenia" }],
                        },
                    ],
                })
            }
        >
            Write
        </button>
    ),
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

const land = (thread: ThreadDetail = detail, route = "/community/thread/5") => {
    server.use(
        http.get(`${API}/community/threads/5`, () => HttpResponse.json(thread))
    );
    return renderWithProviders(
        <Routes>
            <Route
                path="/community/thread/:threadId"
                element={<ThreadPage />}
            />
        </Routes>,
        { route }
    );
};

/** The backdrop is portalled into the body, behind the page. */
const art = () =>
    document.body.querySelector<HTMLImageElement>('img[src*="elden-art"]');

const reply = {
    id: 9,
    threadId: 5,
    parentId: null,
    isOpening: false,
    author: null,
    body: null,
    replies: [],
    reactions: [],
    voteCount: 0,
    myReaction: null,
    createdAt: "2026-11-02T00:00:00.000Z",
} as unknown as ThreadDetail["messages"][number];
const opening = { ...reply, id: 8, isOpening: true };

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

    const landOn = (answer: () => Response) => {
        land();
        // Asked after the render, so this one answers first.
        server.use(http.get(`${API}/community/threads/5`, answer));
    };

    it("offers another try when the thread didn't load", async () => {
        landOn(() => new HttpResponse(null, { status: 500 }));
        await screen.findByText("This thread didn’t load");
        expect(screen.queryByText("Thread not found")).toBeNull();
        server.use(
            http.get(`${API}/community/threads/5`, () =>
                HttpResponse.json(detail)
            )
        );
        await userEvent.click(
            await screen.findByRole("button", { name: "Try again" })
        );
        expect(
            await screen.findByRole("heading", { name: "Best boss?" })
        ).toBeInTheDocument();
    });

    it("says a thread that's gone is gone", async () => {
        landOn(() => new HttpResponse(null, { status: 404 }));
        expect(await screen.findByText("Thread not found")).toBeInTheDocument();
    });

    it("goes to the message a link names once, not on every refresh", async () => {
        const scrolled = vi.fn();
        Element.prototype.scrollIntoView = scrolled;
        const { queryClient } = land(
            { ...detail, messages: [opening, reply] },
            "/community/thread/5#message-9"
        );
        await waitFor(() => expect(scrolled).toHaveBeenCalledTimes(1));
        queryClient.setQueryData(["community", "thread", 5], {
            ...detail,
            thread: { ...detail.thread, title: "Best boss yet?" },
            messages: [opening, { ...reply, voteCount: 1 }],
        });
        await screen.findByRole("heading", { name: "Best boss yet?" });
        expect(scrolled).toHaveBeenCalledTimes(1);
    });

    it("stops saying who you're answering once the reply is posted", async () => {
        Element.prototype.scrollIntoView = vi.fn();
        auth.user = { id: "me", username: "me" };
        server.use(
            http.post(`${API}/community/threads/5/messages`, () =>
                HttpResponse.json({ id: 10 }, { status: 201 })
            )
        );
        land({
            ...detail,
            messages: [
                {
                    ...reply,
                    isOpening: true,
                    author: {
                        id: "u2",
                        username: "sable",
                        avatarUrl: null,
                        accent: "violet",
                    },
                } as unknown as ThreadDetail["messages"][number],
            ],
        });
        await userEvent.click(
            await screen.findByRole("button", { name: /^Reply/ })
        );
        expect(screen.getByText(/Replying to/)).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Write" }));
        await userEvent.click(
            screen.getByRole("button", { name: "Post reply" })
        );
        await waitFor(() =>
            expect(screen.queryByText(/Replying to/)).toBeNull()
        );
    });
});
