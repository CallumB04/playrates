import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { closeFeedback } from "../lib/feedbackBox";
import { buildProfile } from "../test/msw/handlers";
import { renderWithProviders } from "../test/renderWithProviders";
import FeedbackHost from "./feedback/FeedbackHost";
import Footer from "./Footer";

vi.mock("../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

afterEach(() => act(() => closeFeedback()));

describe("Footer", () => {
    it("opens the feedback box for a member, apart from the page links", async () => {
        renderWithProviders(
            <>
                <Footer />
                <FeedbackHost />
            </>
        );
        const button = await screen.findByRole("button", {
            name: "Send feedback",
        });
        expect(
            screen.getByRole("navigation", { name: "Footer" })
        ).not.toContainElement(button);
        await userEvent.click(button);
        expect(
            await screen.findByRole("dialog", { name: "Send feedback" })
        ).toBeInTheDocument();
    });
});
