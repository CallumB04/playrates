import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createTestQueryClient } from "../test/renderWithProviders";
import { orderSaved } from "../lib/orderSaves";
import { ORDER_SETTLE_MS, useSettledOrder } from "./useSettledOrder";

type Order = number[];

/** A save answered by hand, to land the answers in any order. */
const setup = (client = createTestQueryClient()) => {
    const answers: { ok: () => void; fail: () => void }[] = [];
    let screen: Order = [1, 2, 3];
    const save = vi.fn(
        (order: Order) =>
            new Promise<Order>((resolve, reject) =>
                answers.push({
                    ok: () => resolve(order),
                    fail: () => reject(new Error("no")),
                })
            )
    );
    const onSaved = vi.fn();
    const onFailed = vi.fn();
    const hook = renderHook(
        () =>
            useSettledOrder<Order, Order>("list", {
                show: async (order) => {
                    const before = screen;
                    screen = order;
                    return () => (screen = before);
                },
                save,
                onSaved,
                onFailed,
            }),
        {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        }
    );
    return {
        client,
        move: (order: Order) => hook.result.current(order),
        unmount: hook.unmount,
        answers,
        save,
        onSaved,
        onFailed,
        onScreen: () => screen,
    };
};

const pause = () => act(() => vi.advanceTimersByTimeAsync(ORDER_SETTLE_MS + 1));
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("useSettledOrder", () => {
    it("shows every move at once and sends only the last", async () => {
        const { move, save, onScreen } = setup();
        void move([2, 1, 3]);
        expect(onScreen()).toEqual([2, 1, 3]);
        void move([2, 3, 1]);
        expect(onScreen()).toEqual([2, 3, 1]);
        expect(save).not.toHaveBeenCalled();

        await pause();
        expect(save.mock.calls).toEqual([[[2, 3, 1]]]);
    });

    it("sends an order still waiting when the list goes", () => {
        const { move, save, unmount } = setup();
        void move([3, 2, 1]);
        unmount();
        expect(save).toHaveBeenCalledWith([3, 2, 1]);
    });

    it("sends it when the page is hidden or closed, and only once", async () => {
        const { move, save } = setup();
        void move([3, 2, 1]);
        vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
        document.dispatchEvent(new Event("visibilitychange"));
        window.dispatchEvent(new Event("pagehide"));
        await pause();
        expect(save).toHaveBeenCalledTimes(1);
    });

    it("ignores the answer to a move that has been overtaken", async () => {
        const { move, answers, onSaved } = setup();
        void move([2, 1, 3]);
        await pause();
        void move([2, 3, 1]);
        answers[0]!.ok();
        await settle();
        expect(onSaved).not.toHaveBeenCalled();

        await pause();
        answers[1]!.ok();
        await settle();
        expect(onSaved.mock.calls).toEqual([[[2, 3, 1]]]);
    });

    it("goes back to before the whole run when the last move fails", async () => {
        const { move, answers, onFailed, onScreen } = setup();
        void move([2, 1, 3]);
        const last = expect(move([2, 3, 1])).rejects.toThrow("no");
        await pause();
        answers[0]!.fail();
        await last;
        expect(onScreen()).toEqual([1, 2, 3]);
        expect(onFailed).toHaveBeenCalledTimes(1);
    });

    it("says nothing of a failure the next move makes good", async () => {
        const { move, answers, onFailed, onScreen } = setup();
        const first = move([2, 1, 3]);
        await pause();
        void move([2, 3, 1]);
        answers[0]!.fail();
        await expect(first).resolves.toBeUndefined();
        expect(onFailed).not.toHaveBeenCalled();
        expect(onScreen()).toEqual([2, 3, 1]);
    });

    it("sends another component's waiting order for the same list first", () => {
        const client = createTestQueryClient();
        const board = setup(client);
        const page = setup(client);
        void board.move([2, 1, 3]);
        void page.move([2, 1]);
        expect(board.save).toHaveBeenCalledWith([2, 1, 3]);
        expect(page.save).not.toHaveBeenCalled();
    });

    it("lets a change to the list wait for the order to be in", async () => {
        const { client, move, answers, save } = setup();
        void move([3, 2, 1]);
        const added = vi.fn();
        void orderSaved(client, "list").then(added);
        expect(save).toHaveBeenCalledTimes(1);
        await settle();
        expect(added).not.toHaveBeenCalled();

        answers[0]!.ok();
        await settle();
        expect(added).toHaveBeenCalledTimes(1);
    });
});
