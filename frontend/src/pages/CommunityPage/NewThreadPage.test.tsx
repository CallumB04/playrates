import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "../../test/renderWithProviders";
import NewThreadPage from "./NewThreadPage";

const auth = vi.hoisted(() => ({
    user: { id: "u1" } as unknown,
    isLoading: false,
}));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn(), openLogin: vi.fn() }),
}));

const memory = new Map<string, string>();
vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
    removeItem: (key: string) => void memory.delete(key),
});

beforeEach(() => memory.clear());

const open = (route: string) =>
    renderWithProviders(
        <Routes>
            <Route path="/community/new" element={<NewThreadPage />} />
        </Routes>,
        { route }
    );

describe("NewThreadPage", () => {
    it("starts on the topic it was opened from, with the way back to it", async () => {
        open("/community/new?topic=parents");

        expect(
            await screen.findByRole("radio", { name: "Parents" })
        ).toBeChecked();
        // The trail, drawn twice for the two widths.
        for (const link of screen.getAllByRole("link", { name: "Parents" })) {
            expect(link).toHaveAttribute("href", "/community/topic/parents");
        }
        expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/community/topic/parents"
        );
    });

    it("asks for a topic once it's switched to one", async () => {
        const user = userEvent.setup();
        open("/community/new");

        await user.click(await screen.findByRole("radio", { name: "A topic" }));
        await user.click(screen.getByRole("button", { name: "Post thread" }));

        expect(
            await screen.findByText("Pick the topic this thread is about")
        ).toBeInTheDocument();
    });

    it("keeps the chosen topic in the draft", async () => {
        const user = userEvent.setup();
        open("/community/new");

        await user.click(await screen.findByRole("radio", { name: "A topic" }));
        await user.click(
            screen.getByRole("radio", { name: "Looking for group" })
        );

        expect(JSON.parse(memory.get("playrates-draft:thread")!)).toMatchObject(
            { topic: "lfg", game: null }
        );
    });
});
