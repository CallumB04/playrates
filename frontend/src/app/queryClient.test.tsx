import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider, useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { queryClient, PROGRESS_REFRESH_MS } from "./queryClient";
import { NotificationProvider } from "../contexts/NotificationProvider";
import { useNotify } from "../contexts/NotificationContext";
import ToastStack from "../components/feedback/ToastStack";
import { ApiError, queryKeys } from "../api";
import {
    RATE_LIMITED_MESSAGE,
    resetSaveErrors,
    SAVE_FAILED_MESSAGE,
} from "../lib/saveErrors";

type Meta = { quiet?: boolean; bookkeeping?: boolean };

/** Fires one failing save on mount, as a screen would on a click. */
const Saver = ({
    error,
    meta,
    ownMessage,
}: {
    error: unknown;
    meta?: Meta;
    ownMessage?: string;
}) => {
    const notify = useNotify();
    const { mutateAsync } = useMutation({
        mutationFn: () => Promise.reject(error),
        meta,
    });
    useEffect(() => {
        mutateAsync().catch(() => {
            if (ownMessage) notify(ownMessage, "error");
        });
    }, [mutateAsync, notify, ownMessage]);
    return null;
};

const mount = (props: Parameters<typeof Saver>[0]) =>
    render(
        <QueryClientProvider client={queryClient}>
            <NotificationProvider>
                <Saver {...props} />
                <ToastStack />
            </NotificationProvider>
        </QueryClientProvider>
    );

const toasts = () =>
    screen.queryAllByRole("listitem").map((item) => item.textContent);

afterEach(() => {
    resetSaveErrors();
    queryClient.clear();
    vi.useRealTimers();
});

describe("the default error toast", () => {
    it("says so when a save fails and its screen said nothing", async () => {
        mount({
            error: new ApiError("Request failed with status code 500", 500),
        });

        await waitFor(() => expect(toasts()).toEqual([SAVE_FAILED_MESSAGE]));
    });

    it("turns a 429 into plain words", async () => {
        mount({ error: new ApiError("Too many requests", 429) });

        await waitFor(() => expect(toasts()).toEqual([RATE_LIMITED_MESSAGE]));
    });

    it("stays away when the screen raised its own, which still says why", async () => {
        mount({
            error: new ApiError("Too many requests", 429),
            ownMessage: "Couldn’t save that entry",
        });

        await waitFor(() => expect(toasts()).toEqual([RATE_LIMITED_MESSAGE]));
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(toasts()).toHaveLength(1);
    });

    it("keeps the screen’s own words for any other failure", async () => {
        mount({
            error: new ApiError("Internal", 500),
            ownMessage: "Couldn’t save that entry",
        });

        await waitFor(() =>
            expect(toasts()).toEqual(["Couldn’t save that entry"])
        );
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(toasts()).toHaveLength(1);
    });

    it("stays quiet for a save marked quiet, or bookkeeping", async () => {
        mount({ error: new ApiError("x", 500), meta: { quiet: true } });
        mount({ error: new ApiError("x", 500), meta: { bookkeeping: true } });

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(toasts()).toEqual([]);
    });
});

describe("refreshing progress after a change", () => {
    it("waits for a run of changes to finish, then refreshes once", async () => {
        vi.useFakeTimers();
        const invalidate = vi
            .spyOn(queryClient, "invalidateQueries")
            .mockResolvedValue();
        const save = () =>
            queryClient
                .getMutationCache()
                .build(queryClient, { mutationFn: () => Promise.resolve(1) })
                .execute(undefined);

        for (let i = 0; i < 5; i++) {
            await act(() => save());
            await vi.advanceTimersByTimeAsync(PROGRESS_REFRESH_MS / 2);
        }
        expect(invalidate).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(PROGRESS_REFRESH_MS);
        expect(invalidate).toHaveBeenCalledTimes(1);
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.progress.all,
        });
        invalidate.mockRestore();
    });

    it("doesn’t refresh after bookkeeping, which earns nothing", async () => {
        vi.useFakeTimers();
        const invalidate = vi
            .spyOn(queryClient, "invalidateQueries")
            .mockResolvedValue();

        await act(() =>
            queryClient
                .getMutationCache()
                .build(queryClient, {
                    mutationFn: () => Promise.resolve(1),
                    meta: { bookkeeping: true },
                })
                .execute(undefined)
        );
        await vi.advanceTimersByTimeAsync(PROGRESS_REFRESH_MS * 2);

        expect(invalidate).not.toHaveBeenCalled();
        invalidate.mockRestore();
    });
});
