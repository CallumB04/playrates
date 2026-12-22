import { describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { server } from "../../test/msw/server";
import { createTestQueryClient } from "../../test/renderWithProviders";
import { queryKeys } from "../../api";
import { useSetHype, useSetPick } from "./useEvents";

const API = "http://localhost:3000/api/v1";

const run = <T,>(hook: () => T) => {
    const client = createTestQueryClient();
    const { result } = renderHook(hook, {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        ),
    });
    return { client, result };
};

/** Every value the cache held under a key, to catch one flickering out. */
const watch = (
    client: ReturnType<typeof createTestQueryClient>,
    key: readonly unknown[]
) => {
    const seen: string[] = [];
    client.getQueryCache().subscribe((event) => {
        if (
            event.type === "updated" &&
            event.action.type === "success" &&
            event.query.queryHash === JSON.stringify(key)
        ) {
            seen.push(JSON.stringify(event.query.state.data));
        }
    });
    return seen;
};

describe("a run of award picks", () => {
    const key = queryKeys.events.picks("awards");

    it("keeps a pick still saving when an earlier one is answered", async () => {
        const saved: Record<string, number> = {};
        server.use(
            http.put(
                `${API}/me/events/awards/picks/:category`,
                async ({ params, request }) => {
                    const { nomineeId } = (await request.json()) as {
                        nomineeId: number;
                    };
                    saved[String(params.category)] = nomineeId;
                    return HttpResponse.json(saved);
                }
            )
        );
        const { client, result } = run(() => useSetPick("awards"));
        client.setQueryData(key, {});
        const seen = watch(client, key);

        await act(() =>
            Promise.all([
                result.current.mutateAsync({ categoryId: 1, nomineeId: 11 }),
                result.current.mutateAsync({ categoryId: 2, nomineeId: 22 }),
            ])
        );
        expect(client.getQueryData(key)).toEqual({ 1: 11, 2: 22 });
        const both = seen.indexOf('{"1":11,"2":22}');
        expect(both).toBeGreaterThan(-1);
        expect(new Set(seen.slice(both)).size).toBe(1);
    });

    it("takes back only the pick that failed", async () => {
        server.use(
            http.put(`${API}/me/events/awards/picks/:category`, ({ params }) =>
                params.category === "1"
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json({ 2: 22 })
            )
        );
        const { client, result } = run(() => useSetPick("awards"));
        client.setQueryData(key, { 1: 10 });

        await act(async () => {
            const failing = result.current.mutateAsync({
                categoryId: 1,
                nomineeId: 11,
            });
            const saving = result.current.mutateAsync({
                categoryId: 2,
                nomineeId: 22,
            });
            await expect(failing).rejects.toThrow();
            expect(client.getQueryData(key)).toEqual({ 1: 10, 2: 22 });
            await saving;
        });
    });
});

describe("a run of hype", () => {
    it("takes back only the reveal that failed", async () => {
        const key = queryKeys.events.hype("showcase");
        server.use(
            http.all(`${API}/me/events/showcase/hype/:reveal`, ({ params }) =>
                params.reveal === "1"
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json([2])
            )
        );
        const { client, result } = run(() => useSetHype("showcase"));
        client.setQueryData(key, []);

        await act(async () => {
            const failing = result.current.mutateAsync({
                revealId: 1,
                on: true,
            });
            const saving = result.current.mutateAsync({
                revealId: 2,
                on: true,
            });
            await expect(failing).rejects.toThrow();
            expect(client.getQueryData(key)).toEqual([2]);
            await saving;
        });
        await waitFor(() => expect(client.getQueryData(key)).toEqual([2]));
    });
});
