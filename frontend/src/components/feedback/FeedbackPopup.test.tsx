import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import FeedbackPopup from "./FeedbackPopup";

const API = "http://localhost:3000/api/v1";

const open = () => {
    const sent: unknown[] = [];
    server.use(
        http.post(`${API}/feedback`, async ({ request }) => {
            sent.push(await request.json());
            return new HttpResponse(null, { status: 201 });
        })
    );
    const onClose = vi.fn();
    renderWithProviders(<FeedbackPopup page="/library" onClose={onClose} />);
    return { sent, onClose };
};
const button = () => screen.getByRole("button", { name: "Send" });

describe("FeedbackPopup", () => {
    it("sends a score alone, with the page and no kind", async () => {
        const { sent, onClose } = open();
        expect(button()).toBeDisabled();
        await userEvent.click(screen.getByRole("radio", { name: "Likely" }));
        await userEvent.click(button());
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(sent).toEqual([{ page: "/library", rating: 4 }]);
    });

    it("sends a message alone", async () => {
        const { sent, onClose } = open();
        await userEvent.type(
            screen.getByLabelText(/Your message/),
            "  It broke "
        );
        await userEvent.click(button());
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(sent).toEqual([{ page: "/library", message: "It broke" }]);
    });

    it("shows five faces, from least to most likely", () => {
        open();
        expect(
            screen
                .getAllByRole("radio")
                .map((face) => face.getAttribute("aria-label"))
        ).toEqual([
            "Not at all likely",
            "Not very likely",
            "Not sure",
            "Likely",
            "Very likely",
        ]);
    });

    it("asks before losing what's written", async () => {
        const { onClose } = open();
        await userEvent.type(screen.getByLabelText(/Your message/), "Hello");
        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(onClose).not.toHaveBeenCalled();
        expect(
            await screen.findByText("Discard your feedback?")
        ).toBeInTheDocument();
    });

    it("stays open and says why when it couldn't be sent", async () => {
        const { onClose } = open();
        server.use(
            http.post(`${API}/feedback`, () =>
                HttpResponse.json(
                    {
                        error: {
                            code: "rate_limited",
                            message: "Try again tomorrow.",
                        },
                    },
                    { status: 429 }
                )
            )
        );
        await userEvent.click(
            screen.getByRole("radio", { name: "Not at all likely" })
        );
        await userEvent.click(button());
        expect(await screen.findByText(/Try again/)).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
    });
});
