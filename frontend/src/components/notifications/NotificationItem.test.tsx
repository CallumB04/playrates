import { describe, expect, it, vi } from "vitest";
import {
    act,
    fireEvent,
    renderHook,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AppNotification } from "@playrates/shared";
import { closeFeedback, useFeedbackBox } from "../../lib/feedbackBox";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import { buildFriendEdge, buildProfile } from "../../test/msw/handlers";
import ToastStack from "../feedback/ToastStack";
import { LogFlowContext, type LogFlow } from "../gamelog/useLogFlow";
import NotificationItem from "./NotificationItem";
import { summaryOf } from "./notificationSummary";

// A friend request's Accept and Decline belong to someone signed in.
vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

const API = "http://localhost:3000/api/v1";

const welcome = (overrides: Partial<AppNotification> = {}): AppNotification =>
    ({
        id: 1,
        kind: "welcome",
        createdAt: "2026-01-01T00:00:00.000Z",
        readAt: null,
        archivedAt: null,
        ...overrides,
    }) as AppNotification;

/** Captures the PATCH body, since that is what the row's controls are for. */
/** Which rows the last change to many was for. */
const seenIds = vi.fn();

const capturePatch = () => {
    const seen = vi.fn();
    server.use(
        http.patch(`${API}/me/notifications/:id`, async ({ request }) => {
            seen(await request.json());
            return HttpResponse.json(welcome());
        }),
        // Many at once: what changes, and which, apart.
        http.patch(`${API}/me/notifications`, async ({ request }) => {
            const { ids, ...patch } = (await request.json()) as {
                ids: number[];
            };
            seenIds(ids);
            seen(patch);
            return new HttpResponse(null, { status: 204 });
        })
    );
    return seen;
};

const renderItem = (notification: AppNotification) =>
    renderWithProviders(
        <ul>
            <NotificationItem
                notification={notification}
                onNavigate={() => {}}
            />
        </ul>
    );

describe("NotificationItem", () => {
    it("renders the copy registered against the kind", () => {
        renderItem(welcome());

        expect(screen.getByText("Welcome to PlayRates")).toBeInTheDocument();
    });

    it("welcomes with the way to the library, the community, the Discord and an invite", () => {
        renderItem(welcome());
        const to = (name: string) => screen.getByRole("link", { name });
        expect(to("games")).toHaveAttribute("href", "/library");
        expect(to("community")).toHaveAttribute("href", "/community");
        expect(to("Join our Discord")).toHaveAttribute("target", "_blank");
        expect(
            screen.getByRole("button", { name: "Invite your friends" })
        ).toBeInTheDocument();
    });

    it("wears its kind's solid colour on its mark", () => {
        const { container } = renderItem(
            welcome({
                kind: "list_upvote_milestone",
                listId: 1,
                listName: "Best of",
                milestone: 10,
            } as Partial<AppNotification>)
        );
        expect(
            container.querySelector(".bg-\\[\\#e11d48\\]")
        ).toBeInTheDocument();
        expect(screen.getByText("Unread")).toHaveClass("sr-only");
    });

    /* A kind the server knows and this build does not must still draw a row
       rather than take the menu down with it. */
    it("falls back to a plain row for a kind it cannot render", () => {
        renderItem(welcome({ kind: "unknown" } as Partial<AppNotification>));

        expect(screen.getByText("New notification")).toBeInTheDocument();
    });

    /* No read button and no archive: the mark, with the dot on it, is the
       toggle, and Clear the one control at the end. */
    it("reads and unreads from its mark", async () => {
        const seen = capturePatch();
        const { unmount } = renderItem(welcome());
        expect(screen.getByRole("button", { name: "Clear" })).toBeEnabled();
        await userEvent.click(
            screen.getByRole("button", { name: "Mark as read" })
        );
        await waitFor(() => expect(seen).toHaveBeenCalledWith({ read: true }));
        unmount();

        renderItem(welcome({ readAt: "2026-01-02T00:00:00.000Z" }));
        expect(screen.queryByText("Unread")).not.toBeInTheDocument();
        await userEvent.click(
            screen.getByRole("button", { name: "Mark as unread" })
        );
        await waitFor(() => expect(seen).toHaveBeenCalledWith({ read: false }));
    });

    it("steps a read row's text back, and lifts an unread one's", () => {
        const row = (c: HTMLElement) => c.querySelector("li > div")!;
        const { container, unmount } = renderItem(welcome());
        expect(row(container)).toHaveClass("notification-unread");
        unmount();

        const read = renderItem(
            welcome({ readAt: "2026-01-02T00:00:00.000Z" })
        );
        expect(row(read.container)).toHaveClass("notification-read");
    });

    it("clears a row in one go, and Undo puts it back unread", async () => {
        const seen = capturePatch();
        renderWithProviders(
            <>
                <ul>
                    <NotificationItem
                        notification={welcome()}
                        onNavigate={() => {}}
                    />
                </ul>
                <ToastStack />
            </>
        );

        await userEvent.click(screen.getByRole("button", { name: "Clear" }));
        await waitFor(() =>
            expect(seen).toHaveBeenCalledWith({ archived: true })
        );
        // It says which one went, on a line of its own.
        const toasts = within(
            screen.getByRole("list", { name: "Notifications" })
        );
        expect(toasts.getByText("Cleared")).toBeInTheDocument();
        expect(toasts.getByText("Welcome to PlayRates")).toHaveClass(
            "truncate"
        );

        await userEvent.click(
            await screen.findByRole("button", { name: "Undo" })
        );
        await waitFor(() =>
            expect(seen).toHaveBeenCalledWith({ archived: false, read: false })
        );
    });

    /* A phone clears by swiping left; a scroll down the list, or a mouse,
       never does. */
    it("clears when swiped left by touch, and not when scrolled", async () => {
        const seen = capturePatch();
        const { container } = renderItem(welcome());
        const row = container.querySelector("li")!;
        const touch = { pointerType: "touch", pointerId: 1 };

        fireEvent.pointerDown(row, { ...touch, clientX: 300, clientY: 20 });
        fireEvent.pointerMove(row, { ...touch, clientX: 300, clientY: 80 });
        fireEvent.pointerUp(row, touch);
        fireEvent.pointerDown(row, {
            pointerType: "mouse",
            clientX: 300,
            clientY: 20,
        });
        fireEvent.pointerMove(row, {
            pointerType: "mouse",
            clientX: 100,
            clientY: 20,
        });
        fireEvent.pointerUp(row, { pointerType: "mouse" });
        expect(seen).not.toHaveBeenCalled();

        fireEvent.pointerDown(row, { ...touch, clientX: 300, clientY: 20 });
        fireEvent.pointerMove(row, { ...touch, clientX: 250, clientY: 22 });
        fireEvent.pointerMove(row, { ...touch, clientX: 150, clientY: 24 });
        fireEvent.pointerUp(row, touch);
        await waitFor(() =>
            expect(seen).toHaveBeenCalledWith({ archived: true })
        );
    });

    it("reads or unreads when swiped right by touch", async () => {
        const seen = capturePatch();
        const { container } = renderItem(welcome());
        const row = container.querySelector("li")!;
        const touch = { pointerType: "touch", pointerId: 1 };

        fireEvent.pointerDown(row, { ...touch, clientX: 100, clientY: 20 });
        fireEvent.pointerMove(row, { ...touch, clientX: 150, clientY: 22 });
        fireEvent.pointerMove(row, { ...touch, clientX: 250, clientY: 24 });
        fireEvent.pointerUp(row, touch);
        await waitFor(() => expect(seen).toHaveBeenCalledWith({ read: true }));
    });

    it("clears every row in a group at once", async () => {
        const seen = capturePatch();
        const accepted = (id: number, username: string) =>
            welcome({
                id,
                kind: "friend_accepted",
                actor: {
                    id: username,
                    username,
                    avatarUrl: null,
                    accent: "lime",
                },
            } as unknown as Partial<AppNotification>);
        const group = [accepted(1, "halcyon"), accepted(2, "marlowe")];
        renderWithProviders(
            <ul>
                <NotificationItem
                    notification={group[0]!}
                    group={group}
                    onNavigate={() => {}}
                />
            </ul>
        );

        expect(screen.getByText("halcyon and marlowe")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Clear" }));
        await waitFor(() =>
            expect(seen).toHaveBeenCalledWith({ archived: true })
        );
        expect(seenIds).toHaveBeenLastCalledWith([1, 2]);
    });

    it("says an invited friend got going, and what it paid", () => {
        renderItem({
            ...welcome(),
            kind: "referral_active",
            actor: null,
            username: "audit_ob2",
            xp: 250,
            tokens: 50,
        } as AppNotification);
        const link = screen.getByRole("link", {
            name: /audit_ob2 got going from your invite/,
        });
        expect(link).toHaveAttribute("href", "/user/audit_ob2");
        expect(link).toHaveTextContent("+250 XP");
        expect(link).toHaveTextContent("+50");
    });

    it("warns of a streak at risk, and leads to it", () => {
        renderItem({
            ...welcome(),
            kind: "streak_at_risk",
            weeks: 6,
            shield: false,
            endsAt: "2026-11-01T23:59:59Z",
        } as AppNotification);
        expect(
            screen.getByRole("link", { name: /Your 6 week streak/ })
        ).toHaveAttribute("href", "/progress#streak");
    });

    it("sends a nearly done task to where it's done", () => {
        renderItem({
            ...welcome(),
            kind: "task_nearly_done",
            period: "week",
            quest: "w_rate3",
            label: "Rate 3 games",
            count: 2,
            target: 3,
            xp: 40,
            tokens: 5,
            endsAt: "2026-11-01T23:59:59Z",
        } as AppNotification);
        const link = screen.getByRole("link", { name: /Rate 3 games/ });
        expect(link).toHaveAttribute("href", "/user/devuser/games?type=played");
        expect(link).toHaveTextContent("2 of 3");
    });

    it("says a day is left for the week's or the month's tasks", () => {
        for (const [period, word] of [
            ["week", "weekly"],
            ["month", "monthly"],
        ]) {
            const { unmount } = renderItem({
                ...welcome(),
                kind: "tasks_ending",
                period,
                done: 1,
                total: 3,
                endsAt: "2026-11-01T23:59:59Z",
            } as AppNotification);
            const link = screen.getByRole("link", {
                name: new RegExp(`1 day left to complete your ${word} tasks`),
            });
            expect(link).toHaveAttribute("href", "/progress");
            expect(link).toHaveTextContent("1 of 3 done");
            unmount();
        }
    });

    it("asks whether new games belong in their Gaming 25, and opens it", () => {
        renderItem({
            ...welcome(),
            kind: "gaming_25_nudge",
            games: 5,
        } as AppNotification);
        expect(
            screen.getByText("Time to update your Gaming 25?")
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Open your Gaming 25" })
        ).toHaveAttribute("href", "/user/devuser/gaming-25");
    });

    it("opens the feedback box from the ask", async () => {
        renderItem({ ...welcome(), kind: "feedback_ask" } as AppNotification);
        const box = renderHook(() => useFeedbackBox());
        await userEvent.click(
            screen.getByRole("button", { name: "Send feedback" })
        );
        expect(box.result.current).not.toBeNull();
        act(() => closeFeedback());
    });

    it("says a new badge by name and metal, and leads to the badges", () => {
        renderItem({
            ...welcome(),
            kind: "badge_earned",
            badge: "finisher",
            metal: 2,
        } as AppNotification);
        expect(screen.getByRole("link")).toHaveTextContent(
            /^New badge: Finisher, Silver.*Finish 25 games$/
        );
        expect(screen.getByRole("link")).toHaveAttribute(
            "href",
            "/user/devuser/badges"
        );
    });

    it("says a day's badges as one row, each named once", () => {
        const earned = (id: number, badge: string, metal: number) =>
            ({
                ...welcome({ id }),
                kind: "badge_earned",
                badge,
                metal,
            }) as AppNotification;
        const group = [
            earned(3, "finisher", 2),
            earned(2, "finisher", 1),
            earned(1, "collector", 1),
        ];
        renderWithProviders(
            <ul>
                <NotificationItem
                    notification={group[0]!}
                    group={group}
                    onNavigate={() => {}}
                />
            </ul>
        );
        expect(screen.getByText("3 new badges")).toBeInTheDocument();
        expect(screen.getByText("Finisher and Collector")).toBeInTheDocument();
        expect(summaryOf(group)).toBe("3 new badges");
        expect(summaryOf([group[0]!])).toBe("New badge: Finisher, Silver");
    });

    it("draws a plain row for a kind newer than this tab", () => {
        renderItem(
            welcome({
                kind: "from_the_future",
            } as unknown as Partial<AppNotification>)
        );
        expect(screen.getByText("New notification")).toBeInTheDocument();
    });

    it.each([
        [
            { about: "log", games: 0 },
            "What have you played?",
            "Add a game",
            "/library",
        ],
        [
            { about: "log", games: 2 },
            "What else have you played?",
            "Add a game",
            "/library",
        ],
        [
            { about: "backlog" },
            "What are you meaning to play?",
            "Add a game",
            "/library",
        ],
        [
            { about: "spin", games: 8 },
            "Can’t decide what to play?",
            "Pick my next game",
            "/me/games?type=backlog&edit=pick",
        ],
        [
            { about: "find" },
            "Looking for something new?",
            "Find a game",
            "/library",
        ],
        [
            {
                about: "wishlist",
                gameId: 7,
                gameTitle: "Celeste",
                coverUrl: null,
                releaseDate: "2018-01-25",
            },
            "Have you played Celeste yet?",
            "See the game",
            "/game/7",
        ],
        [
            {
                about: "wishlist",
                gameId: 7,
                gameTitle: "Celeste",
                coverUrl: null,
                releaseDate: "2999-01-25",
            },
            "Celeste comes out on 25 January",
            "See the game",
            "/game/7",
        ],
        [
            { about: "favourites" },
            "Which games are your favourites?",
            "Pick favourites",
            "/me#favourites",
        ],
    ])(
        "sends a first two weeks' nudge where it's done: %j",
        (step, title, label, href) => {
            const n = {
                ...welcome(),
                kind: "first_steps",
                step,
            } as AppNotification;
            renderItem(n);
            expect(screen.getByText(title)).toBeInTheDocument();
            expect(screen.getByRole("link", { name: label })).toHaveAttribute(
                "href",
                href
            );
            expect(summaryOf([n])).toBe(title);
        }
    );

    it("opens the game's log to rate it from a first two weeks' nudge", async () => {
        const seen = capturePatch();
        const open = vi.fn();
        renderWithProviders(
            <LogFlowContext value={{ open } as unknown as LogFlow}>
                <NotificationItem
                    notification={
                        {
                            ...welcome(),
                            kind: "first_steps",
                            step: {
                                about: "rate",
                                gameId: 7,
                                gameTitle: "Celeste",
                                coverUrl: null,
                            },
                        } as AppNotification
                    }
                    onNavigate={vi.fn()}
                />
            </LogFlowContext>
        );
        expect(
            screen.getByText("What did you think of Celeste?")
        ).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Rate it" }));
        expect(open).toHaveBeenCalledWith(7);
        await waitFor(() => expect(seen).toHaveBeenCalledWith({ read: true }));
    });

    it("sends a ready Wrapped to the reader's own year", () => {
        renderItem({
            ...welcome(),
            kind: "wrapped_ready",
            year: 2026,
        } as AppNotification);
        expect(
            screen.getByRole("link", {
                name: /PlayRates Wrapped 2026 is ready/,
            })
        ).toHaveAttribute("href", "/user/devuser/wrapped/2026");
    });

    it("takes a gift to where it's worn, with the sender's face", () => {
        renderItem({
            ...welcome(),
            kind: "gift_received",
            actor: { ...buildFriendEdge().user, username: "halcyon" },
            username: "halcyon",
            item: "colour_mint",
        } as AppNotification);

        expect(
            screen.getByRole("link", { name: /halcyon gifted you the Mint/ })
        ).toHaveAttribute("href", "/progress#name");
        expect(screen.getByText("H")).toBeInTheDocument();
    });

    describe("upvote milestones", () => {
        it("links a message milestone to the message", () => {
            renderItem({
                ...welcome(),
                kind: "community_upvote_milestone",
                threadId: 4,
                threadTitle: "Best boss?",
                messageId: 9,
                excerpt: "The Radiance",
                milestone: 10,
            } as AppNotification);

            expect(
                screen.getByRole("link", {
                    name: /10 reactions on your message/,
                })
            ).toHaveAttribute("href", "/community/thread/4#message-9");
        });

        it("links a review milestone to the review on its game", async () => {
            const seen = capturePatch();
            renderItem({
                ...welcome(),
                kind: "review_upvote_milestone",
                reviewId: 3,
                gameId: 12,
                gameTitle: "Journey",
                coverUrl: null,
                milestone: 5,
            } as AppNotification);

            const link = screen.getByRole("link", {
                name: /5 reactions on your review of Journey/,
            });
            expect(link).toHaveAttribute("href", "/game/12#review-3");
            await userEvent.click(link);
            await waitFor(() =>
                expect(seen).toHaveBeenCalledWith({ read: true })
            );
        });
    });

    describe("community notifications", () => {
        const actor = {
            id: "u2",
            username: "katleen",
            avatarUrl: null,
            accent: "indigo",
            bio: "",
            online: false,
        };

        it("opens a reply at the message, and reads it on the way", async () => {
            const seen = capturePatch();
            renderItem({
                ...welcome(),
                kind: "community_reply",
                actor,
                threadId: 4,
                threadTitle: "Best boss?",
                messageId: 9,
                excerpt: "The Radiance",
            } as AppNotification);

            const link = screen.getByRole("link", { name: /replied to you/ });
            expect(link).toHaveAttribute(
                "href",
                "/community/thread/4#message-9"
            );
            await userEvent.click(link);

            await waitFor(() =>
                expect(seen).toHaveBeenCalledWith({ read: true })
            );
        });

        it("goes nowhere, and says why, when it's about a hidden adult game", () => {
            renderItem({
                ...welcome(),
                kind: "community_reply",
                actor,
                threadId: 4,
                threadTitle: "a thread about an adult game",
                messageId: 9,
                excerpt: "",
                hidden: true,
            } as AppNotification);

            expect(
                screen.queryByRole("link", { name: /replied to you/ })
            ).toBeNull();
            expect(
                screen.getByText("Hidden by your settings.")
            ).toBeInTheDocument();
        });

        it("stops counting a thread's new messages at 99+", () => {
            renderItem({
                ...welcome(),
                kind: "community_thread_activity",
                threadId: 4,
                threadTitle: "Best boss?",
                gameTitle: null,
                coverUrl: null,
                count: 150,
            } as AppNotification);

            expect(
                screen.getByRole("link", { name: /99\+ new messages/ })
            ).toBeInTheDocument();
        });

        it("counts a thread's new messages, and leaves a read one alone", async () => {
            const seen = capturePatch();
            renderItem({
                ...welcome(),
                readAt: "2026-01-02T00:00:00.000Z",
                kind: "community_thread_activity",
                threadId: 4,
                threadTitle: "Best boss?",
                gameTitle: "Hollow Knight",
                coverUrl: null,
                count: 3,
            } as AppNotification);

            const link = screen.getByRole("link", { name: /3 new messages/ });
            await userEvent.click(link);

            expect(link).toHaveAttribute("href", "/community/thread/4");
            expect(seen).not.toHaveBeenCalled();
        });
    });

    describe("announcements", () => {
        const announcement = (overrides: Record<string, unknown> = {}) =>
            ({
                ...welcome(),
                kind: "announcement",
                tone: "warning",
                title: "Down for maintenance",
                body: "Back in an hour.",
                link: null,
                isTest: false,
                ...overrides,
            }) as AppNotification;

        it("wears its tone on its mark: a heads-up amber, an update purple", () => {
            const { container, unmount } = renderItem(announcement());
            expect(
                container.querySelector(".bg-\\[\\#b45309\\]")
            ).toBeInTheDocument();
            unmount();

            const update = renderItem(announcement({ tone: "update" }));
            expect(
                update.container.querySelector(".bg-\\[\\#7c3aed\\]")
            ).toBeInTheDocument();
        });

        it("drops the dot once it's read", () => {
            const { container } = renderItem(
                announcement({ readAt: "2026-01-02T00:00:00.000Z" })
            );
            expect(container.querySelector(".bg-brand")).toBeNull();
        });

        it("shows the words it was sent with, and no link without one", () => {
            renderItem(announcement());

            expect(
                screen.getByText("Down for maintenance")
            ).toBeInTheDocument();
            expect(screen.getByText("Back in an hour.")).toBeInTheDocument();
            expect(screen.queryByRole("link")).not.toBeInTheDocument();
        });

        it("opens its link, and marks itself read on the way", async () => {
            const seen = capturePatch();
            renderItem(announcement({ link: "/community" }));

            const link = screen.getByRole("link", {
                name: /Down for maintenance/,
            });
            await userEvent.click(link);

            expect(link).toHaveAttribute("href", "/community");
            await waitFor(() =>
                expect(seen).toHaveBeenCalledWith({ read: true })
            );
        });

        it("opens a link in its message in a new tab, apart from its own link", () => {
            const { container } = renderItem(
                announcement({
                    link: "/community",
                    body: "Say hi on [Discord](https://discord.gg/abc).",
                })
            );

            const discord = screen.getByRole("link", { name: "Discord" });
            expect(discord).toHaveAttribute("href", "https://discord.gg/abc");
            expect(discord).toHaveAttribute("target", "_blank");
            expect(
                screen.getByRole("link", { name: /Down for maintenance/ })
            ).toHaveAttribute("href", "/community");
            expect(container.querySelector("a a")).toBeNull();
        });

        it("offers nothing to expand when all of it fits", () => {
            renderItem(announcement());
            expect(
                screen.queryByRole("button", { name: /Show more/ })
            ).not.toBeInTheDocument();
        });

        it("can be read in full when the bell cuts it off", async () => {
            // jsdom has no layout: say the clamp is hiding a line.
            vi.spyOn(
                HTMLElement.prototype,
                "scrollHeight",
                "get"
            ).mockReturnValue(80);
            vi.spyOn(
                HTMLElement.prototype,
                "clientHeight",
                "get"
            ).mockReturnValue(60);
            renderItem(announcement());

            const more = screen.getByRole("button", { name: /Show more/ });
            expect(screen.getByText("Back in an hour.")).toHaveClass(
                "line-clamp-3"
            );
            await userEvent.click(more);

            expect(
                screen.getByRole("button", { name: /Show less/ })
            ).toHaveAttribute("aria-expanded", "true");
            expect(screen.getByText("Back in an hour.")).not.toHaveClass(
                "line-clamp-3"
            );
            vi.restoreAllMocks();
        });

        it("says when it is only a test", () => {
            renderItem(announcement({ isTest: true }));
            expect(screen.getByText("Test")).toBeInTheDocument();
        });

        it("has nothing to act on as a preview", () => {
            renderWithProviders(
                <ul>
                    <NotificationItem
                        notification={announcement()}
                        onNavigate={() => {}}
                        preview
                    />
                </ul>
            );
            expect(
                screen.getByRole("button", { name: "Clear" })
            ).toBeDisabled();
        });
    });

    /* Its Accept and Decline are the way out of the inbox; until then it
       stays unread, with nothing else to press. */
    describe("a friend request", () => {
        const request = (relation: string | null) =>
            welcome({
                kind: "friend_request",
                actor: {
                    id: "u2",
                    username: "frostbyte",
                    avatarUrl: null,
                    accent: "indigo",
                },
                relation,
            } as unknown as Partial<AppNotification>);

        it("can be cleared once it has been answered", () => {
            renderItem(request("friend"));
            expect(
                screen.getByRole("button", { name: "Clear" })
            ).toBeInTheDocument();
        });
    });
});
