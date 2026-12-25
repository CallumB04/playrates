import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import type { FriendUser } from "@playrates/shared";
import { queryKeys } from "../../../api";
import { useBlockActions } from "../../../hooks/queries/useFriends";
import { server } from "../../../test/msw/server";
import { buildProfile } from "../../../test/msw/handlers";
import {
    createTestQueryClient,
    renderWithProviders,
} from "../../../test/renderWithProviders";
import GameFans from "./GameFans";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: auth.user, isLoading: false }),
}));

const API = "http://localhost:3000/api/v1";

const person = (id: string, username: string): FriendUser => ({
    id,
    username,
    avatarUrl: null,
    accent: "violet" as FriendUser["accent"],
    bio: "",
    online: false,
});
const marlowe = person("m", "marlowe");
const halcyon = person("h", "halcyon");

/** Who the member has blocked; how often it was asked for comes back. */
const answer = (blocked: () => FriendUser[] | null) => {
    const asked = { times: 0 };
    server.use(
        http.get(`${API}/games/1/fans`, () =>
            HttpResponse.json({
                data: [marlowe, halcyon].map((user) => ({ user, rating: 9 })),
            })
        ),
        http.get(`${API}/me/blocks`, () => {
            asked.times++;
            const people = blocked();
            return people
                ? HttpResponse.json({
                      data: people.map((user) => ({ user, blockedAt: "" })),
                  })
                : new HttpResponse(null, { status: 500 });
        })
    );
    return asked;
};

describe("GameFans", () => {
    beforeEach(() => {
        auth.user = buildProfile();
    });

    it("leaves out someone you've blocked", async () => {
        answer(() => [marlowe]);
        renderWithProviders(<GameFans gameId={1} />);
        expect(await screen.findByText("halcyon")).toBeInTheDocument();
        expect(screen.queryByText("marlowe")).toBeNull();
    });

    it("shows nobody until it knows who you've blocked", async () => {
        const asked = answer(() => null);
        const { container } = renderWithProviders(<GameFans gameId={1} />);
        await waitFor(() => expect(asked.times).toBe(1));
        await new Promise((r) => setTimeout(r, 30));
        expect(container).toBeEmptyDOMElement();
    });

    it("asks once for the session, not once a page", async () => {
        const asked = answer(() => []);
        const { queryClient, unmount } = renderWithProviders(
            <GameFans gameId={1} />
        );
        await screen.findByText("marlowe");
        unmount();
        renderWithProviders(<GameFans gameId={1} />, { queryClient });
        await screen.findByText("marlowe");
        expect(asked.times).toBe(1);
    });

    it("asks nothing of a signed-out visitor, who sees everyone", async () => {
        auth.user = null;
        const asked = answer(() => [marlowe]);
        renderWithProviders(<GameFans gameId={1} />);
        expect(await screen.findByText("marlowe")).toBeInTheDocument();
        expect(asked.times).toBe(0);
    });
});

describe("blocking someone", () => {
    beforeEach(() => {
        auth.user = buildProfile();
    });

    it("takes them off a page already visited, and forgets the lists they were in", async () => {
        const blocked: FriendUser[] = [];
        answer(() => blocked);
        server.use(
            http.post(`${API}/me/blocks`, () => {
                blocked.push(marlowe);
                return new HttpResponse(null, { status: 204 });
            })
        );
        const queryClient = createTestQueryClient();
        const { unmount } = renderWithProviders(<GameFans gameId={1} />, {
            queryClient,
        });
        await screen.findByText("marlowe");
        unmount();

        const kept = [
            queryKeys.lists.popular(1, 5),
            queryKeys.gaming25.mostLoved(5),
            queryKeys.progress.siteBoard("week", "me"),
            queryKeys.events.leaderboard("the-game-awards"),
        ];
        for (const key of kept) queryClient.setQueryData(key, []);
        queryClient.setQueryData(queryKeys.progress.me, {});

        const { result } = renderHook(() => useBlockActions(), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={queryClient}>
                    {children}
                </QueryClientProvider>
            ),
        });
        await act(() => result.current.block.mutateAsync("m"));

        for (const key of kept) {
            expect(queryClient.getQueryData(key)).toBeUndefined();
        }
        // Your own progress has nobody else in it.
        expect(queryClient.getQueryData(queryKeys.progress.me)).toBeDefined();

        renderWithProviders(<GameFans gameId={1} />, { queryClient });
        expect(await screen.findByText("halcyon")).toBeInTheDocument();
        expect(screen.queryByText("marlowe")).toBeNull();
    });
});
