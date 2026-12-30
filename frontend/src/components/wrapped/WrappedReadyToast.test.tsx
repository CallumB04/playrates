import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useLocation } from "react-router-dom";
import type { AppNotification } from "@playrates/shared";
import { queryKeys } from "../../api";
import { PAUSE_AFTER_LOAD_MS } from "../../hooks/useAtAPause";
import { buildProfile } from "../../test/msw/handlers";
import { server } from "../../test/msw/server";
import {
    createTestQueryClient,
    renderWithProviders,
} from "../../test/renderWithProviders";
import ToastStack from "../feedback/ToastStack";
import WrappedReadyToast from "./WrappedReadyToast";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));

const API = "http://localhost:3000/api/v1";
const TEXT = "Your PlayRates Wrapped 2026 is ready";
const PATH = "/user/halcyon/wrapped/2026";

const ready = (over: Partial<AppNotification> = {}): AppNotification =>
    ({
        id: 9,
        kind: "wrapped_ready",
        year: 2026,
        createdAt: "2026-12-24T10:00:00Z",
        readAt: null,
        archivedAt: null,
        ...over,
    }) as AppNotification;

const feed = (rows: AppNotification[]) => ({
    data: rows,
    total: rows.length,
    unread: rows.length,
    awaitingAnswer: 0,
});

let rows: AppNotification[];
let patched: unknown[];

const Where = () => <p data-testid="path">{useLocation().pathname}</p>;

const mount = (
    route = "/",
    queryClient = createTestQueryClient(),
    extra: React.ReactNode = null
) =>
    renderWithProviders(
        <>
            <WrappedReadyToast username="halcyon" />
            <Where />
            {extra}
            <ToastStack />
        </>,
        { route, queryClient }
    );

type Client = ReturnType<typeof createTestQueryClient>;
const listed = (client: Client) =>
    waitFor(() =>
        expect(
            client.getQueryState(queryKeys.notifications.list(false))?.status
        ).toBe("success")
    );
/** What a run of saves sets off: progress read again. */
const saved = (client: Client) =>
    act(() => client.invalidateQueries({ queryKey: queryKeys.progress.all }));
const pause = () =>
    act(() => vi.advanceTimersByTimeAsync(PAUSE_AFTER_LOAD_MS + 100));

beforeEach(() => {
    vi.useFakeTimers({
        shouldAdvanceTime: true,
        now: new Date("2026-12-24T12:00:00Z"),
    });
    vi.spyOn(performance, "timeOrigin", "get").mockReturnValue(
        Date.now() - 1000
    );
    auth.user = buildProfile();
    rows = [];
    patched = [];
    server.use(
        http.get(`${API}/me/notifications`, () =>
            HttpResponse.json(feed(rows))
        ),
        http.patch(`${API}/me/notifications/:id`, async ({ request }) => {
            patched.push(await request.json());
            return HttpResponse.json(ready());
        })
    );
    return () => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    };
});

describe("WrappedReadyToast", () => {
    it("says so once, at a pause, when a save brings a Wrapped", async () => {
        const { queryClient } = mount();
        await listed(queryClient);
        await waitFor(() =>
            expect(
                queryClient.getQueryState(queryKeys.progress.me)?.status
            ).toBe("success")
        );
        rows = [ready()];
        await saved(queryClient);
        expect(screen.queryByText(TEXT)).toBeNull();

        await pause();
        expect(await screen.findByText(TEXT)).toBeInTheDocument();

        await saved(queryClient);
        await pause();
        expect(screen.getAllByText(TEXT)).toHaveLength(1);
    });

    it("has the Wrapped asked for again, so it’s there to open", async () => {
        const client = createTestQueryClient();
        const key = queryKeys.wrapped.byYear("halcyon", 2026);
        client.setQueryData(key, { eligible: false });
        mount("/", client);
        await listed(client);
        expect(client.getQueryState(key)?.isInvalidated).toBe(false);

        rows = [ready()];
        await act(() =>
            client.invalidateQueries({
                queryKey: queryKeys.notifications.list(false),
            })
        );
        await waitFor(() =>
            expect(client.getQueryState(key)?.isInvalidated).toBe(true)
        );
    });

    it("opens the Wrapped and reads its row in the bell", async () => {
        const { queryClient } = mount();
        await listed(queryClient);
        rows = [ready()];
        await act(() => queryClient.invalidateQueries());
        await pause();

        await userEvent.click(
            await screen.findByRole("button", { name: "Open" })
        );
        expect(screen.getByTestId("path")).toHaveTextContent(PATH);
        await waitFor(() => expect(patched).toEqual([{ read: true }]));
    });

    it("says nothing of one that was already waiting in the bell", async () => {
        rows = [ready()];
        const { queryClient } = mount();
        await listed(queryClient);
        await pause();
        await act(() => queryClient.invalidateQueries());
        await pause();
        expect(screen.queryByText(TEXT)).toBeNull();
    });

    it("doesn’t take a list kept from an earlier visit for the start of this one", async () => {
        const client = createTestQueryClient();
        client.setQueryData(queryKeys.notifications.list(false), feed([]), {
            updatedAt: performance.timeOrigin - 60_000,
        });
        rows = [ready()];
        mount("/", client);
        await waitFor(() =>
            expect(
                client.getQueryData<{ data: unknown[] }>(
                    queryKeys.notifications.list(false)
                )?.data
            ).toHaveLength(1)
        );
        await pause();
        expect(screen.queryByText(TEXT)).toBeNull();
    });

    it("waits for an open popup to close", async () => {
        const { queryClient, rerender } = mount(
            "/",
            undefined,
            <div role="dialog" aria-modal="true" aria-label="Log a game" />
        );
        await listed(queryClient);
        rows = [ready()];
        await act(() => queryClient.invalidateQueries());
        await pause();
        expect(screen.queryByText(TEXT)).toBeNull();

        rerender(
            <>
                <WrappedReadyToast username="halcyon" />
                <Where />
                {null}
                <ToastStack />
            </>
        );
        await pause();
        expect(await screen.findByText(TEXT)).toBeInTheDocument();
    });

    it("says nothing to someone already on their Wrapped", async () => {
        const { queryClient } = mount(PATH);
        await listed(queryClient);
        rows = [ready()];
        await act(() => queryClient.invalidateQueries());
        await pause();
        expect(screen.queryByText(TEXT)).toBeNull();
    });

    it("asks for nothing once the season is over", async () => {
        vi.setSystemTime(new Date("2027-01-20T12:00:00Z"));
        const { queryClient } = mount();
        await pause();
        expect(
            queryClient.getQueryState(queryKeys.notifications.list(false))
        ).toBeUndefined();
    });
});
