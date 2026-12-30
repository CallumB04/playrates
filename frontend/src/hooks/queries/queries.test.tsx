import { describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { server } from "../../test/msw/server";
import { createTestQueryClient } from "../../test/renderWithProviders";
import {
    buildGame,
    buildGameLog,
    buildLogBundle,
    buildProfile,
    buildShelfEntry,
    paginated,
} from "../../test/msw/handlers";
import { useGame, useGames, useGameTimeToBeat, useSiteStats } from "./useGames";
import {
    useLogMutations,
    useMyGameLogIds,
    useMyLogBundle,
    useQuickAdd,
    useUserShelf,
} from "./useGameLogs";
import { NotificationProvider } from "../../contexts/NotificationProvider";
import { useUserReviews } from "./useReviews";
import { useProfile } from "./useProfiles";
import { useCommunityMutations } from "./useCommunity";
import { queryKeys } from "../../api";

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

const API = "http://localhost:3000/api/v1";

/** A fresh client per hook under test, so caches never leak between tests. */
const wrapper = () => {
    const client = createTestQueryClient();
    const Wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    Wrapper.displayName = "TestQueryWrapper";
    return Wrapper;
};

describe("log mutations", () => {
    /* Shelf counts come from the stats, so a game added to the backlog
       has to show in them without a reload. */
    it("refreshes the shelf counts after a log is saved", async () => {
        const client = createTestQueryClient();
        const Wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );
        server.use(
            http.post(`${API}/me/logs`, () => HttpResponse.json(buildGameLog()))
        );
        client.setQueryData(["userStats", "devuser", "all"], { logCount: 0 });

        const { result } = renderHook(() => useLogMutations(), {
            wrapper: Wrapper,
        });
        await result.current.create.mutateAsync({
            gameId: 1,
            status: "backlog",
        });

        expect(
            client.getQueryState(["userStats", "devuser", "all"])?.isInvalidated
        ).toBe(true);
    });

    /* Logging from home left your level and who you share games with as
       they were until their own refetch. Progress waits for the one
       refresh after a run of saves (app/queryClient): one per save ate
       the write limit the saves needed. */
    it("refreshes profiles and the people you share games with, leaving progress for later", async () => {
        const client = createTestQueryClient();
        const Wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );
        server.use(
            http.patch(`${API}/me/logs/7`, () =>
                HttpResponse.json(buildGameLog({ id: 7 }))
            )
        );
        client.setQueryData(queryKeys.progress.me, {});
        const keys = [
            queryKeys.profiles.me,
            queryKeys.profiles.byUsername("devuser"),
            queryKeys.friends.shared,
            queryKeys.friends.matches,
        ];
        for (const key of keys) client.setQueryData(key, {});

        const { result } = renderHook(() => useLogMutations(), {
            wrapper: Wrapper,
        });
        await result.current.patch.mutateAsync({
            logId: 7,
            input: { status: "played" },
        });

        for (const key of keys) {
            expect(client.getQueryState(key)?.isInvalidated, String(key)).toBe(
                true
            );
        }
        expect(client.getQueryState(queryKeys.progress.me)?.isInvalidated).toBe(
            false
        );
    });
});

describe("community mutations", () => {
    it("refreshes the sendable patch notes after an entry is posted", async () => {
        const client = createTestQueryClient();
        const Wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );
        server.use(
            http.post(`${API}/community/threads/1/messages`, () =>
                HttpResponse.json({})
            )
        );
        client.setQueryData(queryKeys.admin.patchNotes, []);

        const { result } = renderHook(() => useCommunityMutations(), {
            wrapper: Wrapper,
        });
        await result.current.post.mutateAsync({
            threadId: 1,
            input: { body: { type: "doc", content: [] } },
        });

        expect(
            client.getQueryState(queryKeys.admin.patchNotes)?.isInvalidated
        ).toBe(true);
    });
});

describe("quick add", () => {
    const setup = () => {
        const client = createTestQueryClient();
        const Wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                <NotificationProvider>{children}</NotificationProvider>
            </QueryClientProvider>
        );
        client.setQueryData(["gamelogs", "me", "ids"], []);
        const { result } = renderHook(() => useQuickAdd(), {
            wrapper: Wrapper,
        });
        return { client, quickAdd: result.current };
    };

    it("shows the game as logged before the save comes back", async () => {
        let finish!: () => void;
        server.use(
            http.post(`${API}/me/logs`, async () => {
                await new Promise<void>((resolve) => (finish = resolve));
                return HttpResponse.json(buildGameLog());
            })
        );
        const { client, quickAdd } = setup();

        const saving = quickAdd(7, "Lanternfall", "backlog");

        await waitFor(() =>
            expect(client.getQueryData(["gamelogs", "me", "ids"])).toEqual([
                {
                    gameId: 7,
                    status: "backlog",
                    playedStatus: null,
                    rating: null,
                    logs: [
                        {
                            id: -7,
                            system: null,
                            status: "backlog",
                            playedStatus: null,
                            rating: null,
                        },
                    ],
                },
            ])
        );
        finish();
        await saving;
    });

    it("takes it back when the save fails", async () => {
        server.use(
            http.post(`${API}/me/logs`, () =>
                HttpResponse.json({ error: { message: "no" } }, { status: 500 })
            )
        );
        const { client, quickAdd } = setup();

        await expect(quickAdd(7, "Lanternfall", "backlog")).rejects.toThrow();

        expect(client.getQueryData(["gamelogs", "me", "ids"])).toEqual([]);
    });

    it("takes back only the game that failed, not one added since", async () => {
        server.use(
            http.post(`${API}/me/logs`, async ({ request }) => {
                const { gameId } = (await request.json()) as { gameId: number };
                if (gameId === 8) return new Promise<never>(() => {});
                await new Promise((resolve) => setTimeout(resolve, 20));
                return HttpResponse.json(
                    { error: { message: "no" } },
                    { status: 500 }
                );
            })
        );
        const { client, quickAdd } = setup();

        const failing = quickAdd(7, "Lanternfall", "backlog");
        void quickAdd(8, "Tidewake", "backlog");

        await expect(failing).rejects.toThrow();
        expect(client.getQueryData(["gamelogs", "me", "ids"])).toEqual([
            expect.objectContaining({ gameId: 8 }),
        ]);
    });

    const onBacklog = buildGameLog({
        id: 70,
        gameId: 7,
        status: "backlog",
        playedStatus: null,
        system: null,
        platform: null,
    });

    /* A slow phone gives up waiting on a save that did land: it said
       "Couldn't add that" of a game sitting on the backlog. */
    it("counts a save that landed though its answer never came", async () => {
        server.use(
            http.post(`${API}/me/logs`, () => HttpResponse.error()),
            http.get(`${API}/me/logs`, () =>
                HttpResponse.json(buildLogBundle([onBacklog]))
            )
        );
        const { quickAdd } = setup();
        await expect(
            quickAdd(7, "Lanternfall", "backlog")
        ).resolves.toBeUndefined();
    });

    it("counts a game already on that shelf, but not one on another", async () => {
        server.use(
            http.post(`${API}/me/logs`, () =>
                HttpResponse.json(
                    { error: { code: "platform_taken", message: "taken" } },
                    { status: 409 }
                )
            ),
            http.get(`${API}/me/logs`, () =>
                HttpResponse.json(buildLogBundle([onBacklog]))
            )
        );
        const { quickAdd } = setup();
        await expect(
            quickAdd(7, "Lanternfall", "backlog")
        ).resolves.toBeUndefined();
        await expect(quickAdd(7, "Lanternfall", "wishlist")).rejects.toThrow();
    });

    /* Two added in a row on a slow connection: the first one's refresh
       offered the second to be added again. */
    it("keeps a game still being added through a refresh, and waits for it before reading its log", async () => {
        let finish!: () => void;
        let landed = false;
        server.use(
            http.post(`${API}/me/logs`, async () => {
                await new Promise<void>((resolve) => (finish = resolve));
                landed = true;
                return HttpResponse.json(onBacklog);
            }),
            http.get(`${API}/me/game-logs/ids`, () =>
                HttpResponse.json({ data: [] })
            ),
            http.get(`${API}/me/logs`, () =>
                HttpResponse.json(buildLogBundle(landed ? [onBacklog] : []))
            )
        );
        const { client, quickAdd } = setup();
        const Wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );
        const saving = quickAdd(7, "Lanternfall", "backlog");
        await waitFor(() => expect(finish).toBeDefined());

        const ids = renderHook(() => useMyGameLogIds(), { wrapper: Wrapper });
        await ids.result.current.refetch();
        expect(ids.result.current.data).toEqual([
            expect.objectContaining({ gameId: 7, status: "backlog" }),
        ]);

        const seen: number[] = [];
        renderHook(
            () => {
                const { data } = useMyLogBundle(7);
                if (data) seen.push(data.logs.length);
            },
            { wrapper: Wrapper }
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(seen).toEqual([]);
        finish();
        await saving;
        await waitFor(() => expect(seen.at(-1)).toBe(1));
        expect(seen).not.toContain(0);
    });
});

describe("query hooks", () => {
    it("loads the games list", async () => {
        const { result } = renderHook(() => useGames(), {
            wrapper: wrapper(),
        });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data?.data).toHaveLength(2);
        expect(result.current.data?.data[0]?.title).toBe(
            "The Witcher 3: Wild Hunt"
        );
    });

    it("loads the site stats used by the home page", async () => {
        const { result } = renderHook(() => useSiteStats(), {
            wrapper: wrapper(),
        });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual({
            userCount: 2,
            gameCount: 6,
            logCount: 1,
        });
    });

    /**
     * Without the `enabled` guards these fire a request for id 0 or an empty
     * username on first render, and get a 404 back.
     */
    it("does not request a game until it has an id", async () => {
        const spy = vi.fn();
        server.use(
            http.get(`${API}/games/:id`, ({ params }) => {
                spy(params.id);
                return HttpResponse.json({});
            })
        );

        const { result } = renderHook(() => useGame(undefined), {
            wrapper: wrapper(),
        });

        expect(result.current.fetchStatus).toBe("idle");
        expect(spy).not.toHaveBeenCalled();
    });

    it("asks for a game's times only when it says they're pending", async () => {
        const asked = vi.fn();
        const times = { hastily: 1, normally: 2, completely: null, count: 5 };
        server.use(
            http.get(`${API}/games/:id/time-to-beat`, ({ params }) => {
                asked(params.id);
                return HttpResponse.json({ timeToBeat: times });
            })
        );

        const settled = renderHook(
            () => useGameTimeToBeat(buildGame({ id: 1, timeToBeat: null })),
            { wrapper: wrapper() }
        );
        const pending = renderHook(
            () =>
                useGameTimeToBeat(
                    buildGame({
                        id: 2,
                        timeToBeat: null,
                        timeToBeatPending: true,
                    })
                ),
            { wrapper: wrapper() }
        );

        await waitFor(() => expect(pending.result.current).toEqual(times));
        expect(settled.result.current).toBeNull();
        expect(asked.mock.calls).toEqual([["2"]]);
    });

    it("does not request a profile until it has a username", () => {
        const { result } = renderHook(() => useProfile(undefined), {
            wrapper: wrapper(),
        });

        expect(result.current.fetchStatus).toBe("idle");
    });

    it("surfaces a 404 as an error rather than retrying", async () => {
        server.use(
            http.get(`${API}/profiles/:username`, () =>
                HttpResponse.json(
                    {
                        error: {
                            code: "not_found",
                            message: "Profile not found",
                        },
                    },
                    { status: 404 }
                )
            )
        );

        const { result } = renderHook(() => useProfile("ghost"), {
            wrapper: wrapper(),
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toMatchObject({ status: 404 });
    });

    /** The embedded game is what saves a request per tile. */
    it("returns a shelf of games, each with its game and logs", async () => {
        const { result } = renderHook(() => useUserShelf("devuser"), {
            wrapper: wrapper(),
        });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        const entry = result.current.data?.data[0];
        expect(entry?.game?.title).toBe("The Witcher 3: Wild Hunt");
        expect(entry?.gameId).toBe(1);
        expect(entry?.logs).toHaveLength(1);
    });

    it("passes a status filter through to the request", async () => {
        let url = "";
        server.use(
            http.get(`${API}/users/:username/shelf`, ({ request }) => {
                url = request.url;
                return HttpResponse.json(paginated([buildShelfEntry()]));
            })
        );

        const { result } = renderHook(
            () => useUserShelf("devuser", "backlog"),
            { wrapper: wrapper() }
        );

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(url).toContain("status=backlog");
    });

    it("loads a user's reviews with the rating joined on", async () => {
        const { result } = renderHook(() => useUserReviews("devuser"), {
            wrapper: wrapper(),
        });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        const review = result.current.data?.data[0];
        expect(review?.rating).toBe(9.5);
        expect(review?.hoursPlayed).toBe(41);
        expect(review?.author?.username).toBe("devuser");
        // The game rides along, so a review can link back to it from a feed.
        expect(review?.game.title).toBe("The Witcher 3: Wild Hunt");
    });

    it("leaves trending and new releases be, but not the library without your logs", async () => {
        const client = createTestQueryClient();
        const Wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );
        server.use(
            http.post(`${API}/me/logs`, () => HttpResponse.json(buildGameLog()))
        );
        const list = queryKeys.games.list;
        const kept = [
            list({ trending: true, limit: 8 }),
            list({ sort: "released" }),
        ];
        const refreshed = [
            list({ sort: "released", excludeLogged: true }),
            list({ sort: "rating" }),
            queryKeys.games.stats(1),
        ];
        for (const key of [...kept, ...refreshed]) client.setQueryData(key, {});

        const { result } = renderHook(() => useLogMutations(), {
            wrapper: Wrapper,
        });
        await result.current.create.mutateAsync({
            gameId: 1,
            status: "backlog",
        });

        const stale = (key: readonly unknown[]) =>
            client.getQueryState(key)?.isInvalidated;
        expect(kept.map(stale)).toEqual([false, false]);
        expect(refreshed.map(stale)).toEqual([true, true, true]);
    });
});
