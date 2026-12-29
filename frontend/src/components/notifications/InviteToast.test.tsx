import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildProfile } from "../../test/msw/handlers";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import ToastStack from "../feedback/ToastStack";
import InviteToast from "./InviteToast";

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

const API = "http://localhost:3000/api/v1";
const joined = (id: number, username: string, createdAt: string) => ({
    id,
    kind: "referral_joined",
    username,
    actor: null,
    createdAt,
    readAt: null,
    archivedAt: null,
});

const bell = (data: object[], seenAt: string | null = null) => {
    const asked = vi.fn();
    server.use(
        http.get(`${API}/me/notifications`, () => {
            asked();
            return HttpResponse.json({
                data,
                unread: data.length,
                seenAt,
                awaitingAnswer: 0,
                meta: { page: 1, limit: 30, total: data.length },
            });
        })
    );
    return asked;
};
const show = () =>
    renderWithProviders(
        <>
            <InviteToast />
            <ToastStack />
        </>
    );

beforeEach(() => localStorage.clear());

describe("InviteToast", () => {
    it("says who joined from their invite, once on this device", async () => {
        bell([joined(9, "kestrel", "2026-12-29T09:00:00.000Z")]);
        const first = show();
        expect(
            await screen.findByText("kestrel joined from your invite")
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "See their profile" })
        ).toBeInTheDocument();
        first.unmount();

        const asked = bell([joined(9, "kestrel", "2026-12-29T09:00:00.000Z")]);
        show();
        await waitFor(() => expect(asked).toHaveBeenCalled());
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(screen.queryByText(/joined from your invite/)).toBeNull();
    });

    it("says several at once", async () => {
        bell([
            joined(9, "kestrel", "2026-12-29T09:00:00.000Z"),
            joined(8, "marlowe", "2026-12-29T08:00:00.000Z"),
        ]);
        show();
        expect(
            await screen.findByText(
                "kestrel and marlowe joined from your invite"
            )
        ).toBeInTheDocument();
    });

    it("leaves alone what was in the bell when it was last opened", async () => {
        const asked = bell(
            [joined(9, "kestrel", "2026-12-28T09:00:00.000Z")],
            "2026-12-29T09:00:00.000Z"
        );
        show();
        await waitFor(() => expect(asked).toHaveBeenCalled());
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(screen.queryByText(/joined from your invite/)).toBeNull();
    });
});
