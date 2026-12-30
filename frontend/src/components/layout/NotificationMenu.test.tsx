import { useContext } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { askForBell, holdBell, releaseBell } from "../../lib/bellAfterWelcome";
import { renderWithProviders } from "../../test/renderWithProviders";
import { buildProfile } from "../../test/msw/handlers";
import { OpenInvite } from "../notifications/openInvite";
import NotificationMenu from "./NotificationMenu";

vi.mock("../../hooks/queries/useNotifications", () => ({
    useNotifications: () => ({ data: { unread: 1, unreadRows: 1 } }),
}));
vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));
vi.mock("../notifications/NotificationPanel", () => ({
    default: function Panel() {
        return <button onClick={useContext(OpenInvite)}>Invite</button>;
    },
}));

const bell = () => screen.getByRole("button", { name: /^Notifications/ });

// Its own download, which can take a busy machine longer than a test waits.
beforeAll(() => import("../progress/InviteSheet"), 60_000);
beforeEach(() => sessionStorage.clear());

describe("NotificationMenu", () => {
    it("opens itself once, straight from the welcome", async () => {
        askForBell();
        const { unmount } = renderWithProviders(<NotificationMenu />);
        await waitFor(
            () => expect(bell()).toHaveAttribute("aria-expanded", "true"),
            { timeout: 2000 }
        );
        unmount();

        vi.useFakeTimers();
        try {
            renderWithProviders(<NotificationMenu />);
            vi.advanceTimersByTime(3000);
            expect(bell()).toHaveAttribute("aria-expanded", "false");
        } finally {
            vi.useRealTimers();
        }
    });

    it("waits for the favourites pop-up to close when there’s one", () => {
        vi.useFakeTimers();
        try {
            askForBell();
            holdBell();
            renderWithProviders(<NotificationMenu />);
            act(() => vi.advanceTimersByTime(5000));
            expect(bell()).toHaveAttribute("aria-expanded", "false");

            act(() => releaseBell());
            act(() => vi.advanceTimersByTime(1000));
            expect(bell()).toHaveAttribute("aria-expanded", "true");
        } finally {
            vi.useRealTimers();
        }
    });

    it("stays shut when favourites are closed on any other day", () => {
        vi.useFakeTimers();
        try {
            renderWithProviders(<NotificationMenu />);
            act(() => releaseBell());
            act(() => vi.advanceTimersByTime(1000));
            expect(bell()).toHaveAttribute("aria-expanded", "false");
        } finally {
            vi.useRealTimers();
        }
    });

    it("closes for the invite, which stays up without it", async () => {
        renderWithProviders(<NotificationMenu />);
        await userEvent.click(bell());
        await userEvent.click(
            await screen.findByRole("button", { name: "Invite" })
        );
        expect(
            await screen.findByRole("heading", { name: "Invite friends" })
        ).toBeInTheDocument();
        expect(bell()).toHaveAttribute("aria-expanded", "false");
    });
});
