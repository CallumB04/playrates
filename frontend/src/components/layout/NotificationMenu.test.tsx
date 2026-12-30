import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { askForBell } from "../../lib/bellAfterWelcome";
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
});
