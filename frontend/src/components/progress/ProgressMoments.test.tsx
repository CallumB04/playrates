import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { QueryClient } from "@tanstack/react-query";
import { levelFor, type Progress } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { buildProfile, buildProgress } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import ProgressMoments from "./ProgressMoments";
import ToastStack from "../feedback/ToastStack";
import { setWelcomeOpen } from "../../lib/welcomeOpen";
import { resetRetries } from "../../lib/retryUntilSaved";
import { setQuietCelebrations } from "../../lib/celebrations";
import { PAUSE_AFTER_LOAD_MS } from "../../hooks/useAtAPause";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => auth,
    useUser: () => auth.user,
}));

const API = "http://localhost:3000/api/v1";

// jsdom has no canvas; the confetti has nothing to draw on, which is fine.
HTMLCanvasElement.prototype.getContext = () => null;

const progress = (overrides: Partial<Progress> = {}): Progress =>
    buildProgress({
        xp: 120,
        level: levelFor(120),
        tokens: 10,
        streak: {
            weeks: 1,
            best: 1,
            thisWeek: true,
            freeShield: true,
            spareShields: 0,
            history: [],
        },
        ...overrides,
    });

let seen: unknown[];

beforeEach(() => {
    auth.user = buildProfile();
    seen = [];
    localStorage.clear();
    resetRetries();
    server.use(
        http.post(`${API}/me/progress/seen`, async ({ request }) => {
            seen.push(await request.json());
            return new HttpResponse(null, { status: 204 });
        }),
        http.post(
            `${API}/me/progress/revealed`,
            () => new HttpResponse(null, { status: 204 })
        )
    );
});

const respond = (body: Progress) =>
    server.use(http.post(`${API}/me/progress`, () => HttpResponse.json(body)));

describe("ProgressMoments", () => {
    const mount = () =>
        renderWithProviders(
            <>
                <ProgressMoments />
                <ToastStack />
            </>
        );

    /** Past the pause a level-up waits for after the page opens. */
    const pause = () =>
        act(() => vi.advanceTimersByTimeAsync(PAUSE_AFTER_LOAD_MS + 100));

    const levelledUp = (overrides: Partial<Progress> = {}) =>
        progress({
            unseen: {
                xp: [
                    { id: 7, source: "rate", xp: 5 },
                    { id: 8, source: "badge", xp: 50 },
                ],
                badges: [{ badge: "collector", metal: 1, unlockedAt: "" }],
                tokens: 10,
            },
            ...overrides,
        });

    it("says XP and a badge in one toast, and a new level in a popup at a pause", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        respond(levelledUp());
        mount();

        // The badge's own XP goes with the badge, the rest beside it, and
        // the tokens as the coin, said in words only to a screen reader.
        const toast = await screen.findByText(/New badge: Collector, Bronze/);
        expect(toast.closest("li")).toHaveTextContent(
            "New badge: Collector, Bronze · +5 XP · +10 tokens"
        );
        expect(screen.getAllByRole("listitem")).toHaveLength(1);
        await waitFor(() =>
            expect(seen).toContainEqual({
                xpEventId: 8,
                badges: [{ badge: "collector", metal: 1 }],
            })
        );

        // Never on a page just opened.
        expect(screen.queryByRole("dialog")).toBeNull();
        await pause();
        // 120 XP, 55 of it new: from level 1 to 2.
        expect(
            await screen.findByRole("dialog", { name: "Level 2" })
        ).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Nice" }));
        expect(screen.queryByRole("dialog")).toBeNull();
        vi.useRealTimers();
    });

    it("shows levels gained while it waits as one, from the first to the last", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        respond(levelledUp());
        const { queryClient } = mount();
        await waitFor(() => expect(seen).toHaveLength(1));

        respond(
            progress({
                xp: 400,
                level: levelFor(400),
                unseen: {
                    xp: [{ id: 9, source: "finish", xp: 280 }],
                    badges: [],
                    tokens: 0,
                },
            })
        );
        await act(() => queryClient.invalidateQueries());
        await waitFor(() => expect(seen).toHaveLength(2));
        await pause();

        const popup = await screen.findByRole("dialog", {
            name: `Level ${levelFor(400).level}`,
        });
        expect(popup).toHaveTextContent("Up from level 1");
        vi.useRealTimers();
    });

    /* A 400-game import paid its XP in rounds, and the same level's popup
       came back after each "Nice". */
    it("shows a level's popup once, however many rounds of XP follow it", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        respond(levelledUp());
        const { queryClient } = mount();
        await pause();
        await userEvent.click(
            await screen.findByRole("button", { name: "Nice" })
        );
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        // More XP, the same level: nothing to show.
        respond(
            progress({
                xp: levelledUp().xp + 5,
                level: levelledUp().level,
                unseen: {
                    xp: [{ id: 50, source: "log", xp: 5 }],
                    badges: [],
                    tokens: 0,
                },
            })
        );
        await act(() => queryClient.invalidateQueries());
        await pause();
        expect(screen.queryByRole("dialog")).toBeNull();

        // Another level straight after: a toast, not a second popup.
        respond(
            progress({
                xp: 2000,
                level: levelFor(2000),
                unseen: {
                    xp: [{ id: 51, source: "log", xp: 1000 }],
                    badges: [],
                    tokens: 0,
                },
            })
        );
        await act(() => queryClient.invalidateQueries());
        await pause();
        expect(screen.queryByRole("dialog")).toBeNull();
        vi.useRealTimers();
    });

    it("waits for a pause in clicking before a level-up", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        respond(levelledUp());
        mount();
        await waitFor(() => expect(seen).toHaveLength(1));

        await act(() => vi.advanceTimersByTimeAsync(PAUSE_AFTER_LOAD_MS - 500));
        act(() => {
            window.dispatchEvent(new Event("pointerdown"));
        });
        await act(() => vi.advanceTimersByTimeAsync(1000));
        expect(screen.queryByRole("dialog")).toBeNull();

        await pause();
        expect(await screen.findByRole("dialog")).toBeInTheDocument();
        vi.useRealTimers();
    });

    it("never plays a moment twice when marking it seen failed", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        let refuse = true;
        server.use(
            http.post(`${API}/me/progress/seen`, async ({ request }) => {
                seen.push(await request.json());
                return refuse
                    ? new HttpResponse(null, { status: 429 })
                    : new HttpResponse(null, { status: 204 });
            })
        );
        respond(levelledUp());
        const first = mount();
        await screen.findByText(/New badge: Collector/);
        await pause();
        await userEvent.click(
            await screen.findByRole("button", { name: "Nice" })
        );
        first.unmount();

        // A reload, the server still saying none of it was seen.
        mount();
        await waitFor(() => expect(seen.length).toBeGreaterThan(1));
        await pause();
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.queryByText(/New badge/)).toBeNull();

        // And it keeps sending until the save lands.
        refuse = false;
        const tries = seen.length;
        await act(() => vi.advanceTimersByTimeAsync(20_000));
        expect(seen.length).toBeGreaterThan(tries);
        vi.useRealTimers();
    });

    it("says a level in a toast, and plain XP not at all, when quieter", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        setQuietCelebrations(true);
        respond(
            progress({
                unseen: {
                    xp: [{ id: 7, source: "rate", xp: 55 }],
                    badges: [],
                    tokens: 0,
                },
            })
        );
        mount();
        await waitFor(() => expect(seen).toHaveLength(1));
        expect(screen.queryByText(/XP/)).toBeNull();

        await pause();
        expect(await screen.findByText("Level 2")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).toBeNull();
        setQuietCelebrations(false);
        vi.useRealTimers();
    });

    it("says XP at once when there's no new level to wait for", async () => {
        respond(
            progress({
                xp: 50,
                level: levelFor(50),
                unseen: {
                    xp: [{ id: 3, source: "rate", xp: 5 }],
                    badges: [],
                    tokens: 0,
                },
            })
        );
        renderWithProviders(
            <>
                <ProgressMoments />
                <ToastStack />
            </>
        );
        expect(
            await screen.findByText(": Rated a game", { exact: false })
        ).toHaveTextContent("+5 XP: Rated a game");
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("marks the Founding Member badge seen without a word, and holds the rest until after the welcome", async () => {
        respond(
            progress({
                xp: 50,
                level: levelFor(50),
                unseen: {
                    xp: [{ id: 3, source: "rate", xp: 5 }],
                    badges: [
                        { badge: "founding_member", metal: 4, unlockedAt: "" },
                    ],
                    tokens: 0,
                },
            })
        );
        renderWithProviders(
            <>
                <ProgressMoments />
                <ToastStack />
            </>,
            { route: "/join/confirmed" }
        );

        await waitFor(() =>
            expect(seen).toContainEqual({
                badges: [{ badge: "founding_member", metal: 4 }],
            })
        );
        expect(screen.queryByText(/Founding Member/)).toBeNull();
        expect(screen.queryByText(/Rated a game/)).toBeNull();
    });

    it("says no XP over the welcome, and holds a badge until it closes", async () => {
        setWelcomeOpen(true);
        respond(
            progress({
                xp: 50,
                level: levelFor(50),
                unseen: {
                    xp: [{ id: 4, source: "play", xp: 10 }],
                    badges: [{ badge: "collector", metal: 1, unlockedAt: "" }],
                    tokens: 0,
                },
            })
        );
        renderWithProviders(
            <>
                <ProgressMoments />
                <ToastStack />
            </>
        );

        await waitFor(() =>
            expect(seen).toContainEqual({ xpEventId: 4, badges: [] })
        );
        expect(screen.queryByText(/XP/)).toBeNull();
        expect(screen.queryByText(/New badge/)).toBeNull();

        act(() => setWelcomeOpen(false));
        expect(
            await screen.findByText("New badge: Collector, Bronze")
        ).toBeInTheDocument();
    });

    it("holds a badge for an account the welcome is still owed to", async () => {
        auth.user = buildProfile({
            onboardedAt: null,
            usernameChosenAt: "2026-11-12T00:00:00.000Z",
        });
        respond(
            progress({
                xp: 50,
                level: levelFor(50),
                unseen: {
                    xp: [],
                    badges: [{ badge: "collector", metal: 1, unlockedAt: "" }],
                    tokens: 0,
                },
            })
        );
        mount();

        await waitFor(() => expect(screen.queryByText(/New badge/)).toBeNull());
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(screen.queryByText(/New badge/)).toBeNull();
        expect(seen).not.toContainEqual(
            expect.objectContaining({
                badges: [{ badge: "collector", metal: 1 }],
            })
        );
    });

    it("reads the profile again when progress reaches a new level", async () => {
        const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries");
        // The profile was fetched at level 1; progress is now at 2.
        respond(progress());
        renderWithProviders(<ProgressMoments />);
        await waitFor(() =>
            expect(invalidate).toHaveBeenCalledWith({ queryKey: ["profiles"] })
        );
        invalidate.mockRestore();
    });

    it("leaves the profile alone while the levels agree", async () => {
        const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries");
        respond(progress({ xp: 50, level: levelFor(50) }));
        renderWithProviders(<ProgressMoments />);
        await waitFor(() => expect(seen).toEqual([]));
        expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ["profiles"] });
        invalidate.mockRestore();
    });

    it("plays nothing when there's nothing new", async () => {
        respond(progress());
        renderWithProviders(<ProgressMoments />);
        await waitFor(() => expect(seen).toEqual([]));
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("plays the launch reveal once for a member from before, and marks it", async () => {
        let revealed = 0;
        server.use(
            http.post(`${API}/me/progress/revealed`, () => {
                revealed++;
                return new HttpResponse(null, { status: 204 });
            }),
            http.get(`${API}/progress/devuser/badges`, () =>
                HttpResponse.json({
                    level: 3,
                    xp: 400,
                    frame: null,
                    held: [],
                    showcase: [],
                    layout: "row",
                    progress: [],
                })
            )
        );
        respond(progress({ reveal: true, xp: 400, level: levelFor(400) }));
        renderWithProviders(<ProgressMoments />);
        const user = userEvent.setup({ delay: null });

        expect(
            await screen.findByRole("dialog", {
                name: "Here’s what you’ve done so far",
            })
        ).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Skip" }));
        await user.click(screen.getByRole("button", { name: "Done" }));
        await waitFor(() => expect(revealed).toBe(1));
    });
});
