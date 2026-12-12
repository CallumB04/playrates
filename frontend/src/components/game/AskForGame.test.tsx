import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import AskForGame from "./AskForGame";

const auth = vi.hoisted(() => ({ user: null as unknown }));
const openSignup = vi.hoisted(() => vi.fn());
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup, openLogin: vi.fn() }),
}));

const API = "http://localhost:3000/api/v1";

beforeEach(() => {
    auth.user = { id: "u1" };
    openSignup.mockReset();
});

describe("AskForGame", () => {
    it("sends the search as the game asked for, with a note", async () => {
        let sent: unknown = null;
        server.use(
            http.post(`${API}/game-requests`, async ({ request }) => {
                sent = await request.json();
                return HttpResponse.json(
                    {
                        id: 1,
                        title: "Skies of Arcadia",
                        note: "Dreamcast",
                        status: "open",
                        createdAt: "2026-12-12T00:00:00.000Z",
                    },
                    { status: 201 }
                );
            })
        );
        const user = userEvent.setup();
        renderWithProviders(<AskForGame term="Skies of Arcadia" />);

        await user.click(screen.getByRole("button", { name: "Ask for it" }));
        expect(await screen.findByLabelText("Game")).toHaveValue(
            "Skies of Arcadia"
        );
        await user.type(
            screen.getByLabelText("Anything that helps me find it"),
            "Dreamcast"
        );
        await user.click(screen.getByRole("button", { name: "Send" }));

        await waitFor(() =>
            expect(sent).toEqual({
                title: "Skies of Arcadia",
                note: "Dreamcast",
            })
        );
        await waitFor(() =>
            expect(
                screen.queryByRole("dialog", { name: "Ask for a game" })
            ).toBeNull()
        );
    });

    it("won't send without a game", async () => {
        const user = userEvent.setup();
        renderWithProviders(<AskForGame term="" />);

        await user.click(screen.getByRole("button", { name: "Ask for it" }));
        await user.click(await screen.findByRole("button", { name: "Send" }));

        expect(await screen.findByText("Say which game")).toBeInTheDocument();
    });

    it("asks before dropping what was written", async () => {
        const user = userEvent.setup();
        renderWithProviders(<AskForGame term="Wordle" />);

        await user.click(screen.getByRole("button", { name: "Ask for it" }));
        await user.type(
            await screen.findByLabelText("Anything that helps me find it"),
            "The NYT one"
        );
        await user.click(screen.getByRole("button", { name: "Cancel" }));

        expect(
            await screen.findByRole("button", { name: "Keep editing" })
        ).toBeInTheDocument();
    });

    it("asks someone signed out to join first", async () => {
        auth.user = null;
        const user = userEvent.setup();
        renderWithProviders(<AskForGame term="Wordle" />);

        await user.click(screen.getByRole("button", { name: "Ask for it" }));

        expect(openSignup).toHaveBeenCalled();
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});
