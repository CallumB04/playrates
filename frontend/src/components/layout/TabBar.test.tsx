import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MyProfile } from "@playrates/shared";
import { renderWithProviders } from "../../test/renderWithProviders";
import { buildProfile } from "../../test/msw/handlers";
import TabBar from "./TabBar";

let user: MyProfile | null = null;
let isLoading = false;
const openLogin = vi.fn();

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user, isLoading, signOut: vi.fn() }),
}));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openLogin, openSignup: vi.fn() }),
}));
// Setup is the sheet's own test; here it is finished.
vi.mock("../../hooks/useSetupSteps", () => ({ useSetupSteps: () => [] }));

const bar = (route = "/") => {
    renderWithProviders(<TabBar />, { route });
    return within(screen.getByRole("navigation", { name: "Main" }));
};

beforeEach(() => {
    user = buildProfile({ username: "devuser" });
    isLoading = false;
});
afterEach(() => vi.restoreAllMocks());

describe("TabBar", () => {
    it("shows each tab's word under its icon, not only to a screen reader", () => {
        const tabs = bar();
        for (const word of [
            "Home",
            "Library",
            "Community",
            "Events",
            "Profile",
            "More",
        ]) {
            const text = tabs.getByText(word);
            expect(text).not.toHaveClass("sr-only");
        }
    });

    it("marks where you are, sections and their pages alike", () => {
        const tabs = bar("/community/thread/4");
        expect(tabs.getByRole("link", { name: "Community" })).toHaveAttribute(
            "aria-current",
            "page"
        );
        expect(tabs.getByRole("link", { name: "Home" })).not.toHaveAttribute(
            "aria-current"
        );
    });

    it("has a tab of its own for events, lit on an event's page", () => {
        const tabs = bar("/events/the-game-awards-2026");
        expect(tabs.getByRole("link", { name: "Events" })).toHaveAttribute(
            "aria-current",
            "page"
        );
        expect(tabs.getByRole("button", { name: /^More/ })).toHaveClass(
            "text-content-muted"
        );
    });

    // Only More leads to these, so it's the tab that says where you are.
    it.each(["/progress", "/shop", "/settings"])(
        "lights More on %s",
        (path) => {
            expect(
                bar(path).getByRole("button", { name: /^More/ })
            ).toHaveClass("text-content");
        }
    );

    it("leaves More dark elsewhere", () => {
        expect(
            bar("/library").getByRole("button", { name: /^More/ })
        ).toHaveClass("text-content-muted");
    });

    it("lights Profile on your own profile only", () => {
        expect(
            bar("/user/devuser/games?type=backlog").getByRole("link", {
                name: "Profile",
            })
        ).toHaveAttribute("aria-current", "page");
    });

    it("leaves Profile dark on somebody else's", () => {
        expect(
            bar("/user/frostbyte").getByRole("link", { name: "Profile" })
        ).not.toHaveAttribute("aria-current");
    });

    it("offers Log in in Profile's place when signed out", async () => {
        user = null;
        const tabs = bar();
        expect(tabs.queryByRole("link", { name: "Profile" })).toBeNull();
        await userEvent.click(tabs.getByRole("button", { name: "Log in" }));
        expect(openLogin).toHaveBeenCalled();
    });

    /* The menu's contents moved behind More; the header lost its button. */
    it("opens the rest behind More", async () => {
        await userEvent.click(bar().getByRole("button", { name: /^More/ }));
        const sheet = screen.getByRole("dialog", { name: "More" });
        expect(
            within(sheet).getByRole("link", { name: "Settings" })
        ).toBeInTheDocument();
        expect(
            within(sheet).getByRole("button", { name: "Log out" })
        ).toBeInTheDocument();
    });

    it("takes you back to the top from the tab you are on", async () => {
        const scrollTo = vi
            .spyOn(window, "scrollTo")
            .mockImplementation(() => {});
        await userEvent.click(
            bar("/library").getByRole("link", { name: "Library" })
        );
        expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    });

    // Just logged in, the profile a moment behind: offering Log in again
    // looked as if it hadn't worked.
    it("holds the profile's place, not Log in, while the profile loads", () => {
        user = null;
        isLoading = true;
        const tabs = bar();
        expect(tabs.queryByRole("button", { name: "Log in" })).toBeNull();
        expect(tabs.getByText("Profile")).toBeInTheDocument();
    });
});
