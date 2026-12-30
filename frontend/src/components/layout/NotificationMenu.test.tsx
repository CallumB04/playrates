import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { askForBell, holdBell, releaseBell } from "../../lib/bellAfterWelcome";
import { renderWithProviders } from "../../test/renderWithProviders";
import NotificationMenu from "./NotificationMenu";

vi.mock("../../hooks/queries/useNotifications", () => ({
    useNotifications: () => ({ data: { unread: 1, unreadRows: 1 } }),
}));
vi.mock("../notifications/NotificationPanel", () => ({
    default: () => <p>Your notifications</p>,
}));

const bell = () => screen.getByRole("button", { name: /^Notifications/ });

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
});
