import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useNotify } from "../../contexts/NotificationContext";
import { clearFollowUp, holdFollowUp } from "../../lib/followUp";
import { buildGame, buildProfile } from "../../test/msw/handlers";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import ToastStack from "../feedback/ToastStack";
import FollowUpHost from "./FollowUpHost";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));
auth.user = buildProfile();
const review = vi.hoisted(() => vi.fn());
const view = vi.hoisted(() => vi.fn());
vi.mock("./useLogFlow", () => ({ useLogFlow: () => ({ review, view }) }));
vi.mock("../pickNext/PickNextPopup", () => ({
    default: () => <div role="dialog" aria-label="Pick your next game" />,
}));

const API = "http://localhost:3000/api/v1";
const game = { id: 7, title: "Celeste" };
const WAIT = { timeout: 3000 };

const Save = () => {
    const notify = useNotify();
    return (
        <button type="button" onClick={() => notify("Entry saved", "success")}>
            Save
        </button>
    );
};
const At = () => {
    const { pathname, hash } = useLocation();
    return <p data-testid="at">{pathname + hash}</p>;
};
const show = () =>
    renderWithProviders(
        <>
            <At />
            <Save />
            <FollowUpHost />
            <ToastStack />
        </>
    );

afterEach(() => {
    act(() => clearFollowUp());
    review.mockClear();
});

describe("FollowUpHost", () => {
    it("adds a loved game after the favourites already there", async () => {
        const saved: unknown[] = [];
        server.use(
            http.get(`${API}/users/devuser/favourites`, () =>
                HttpResponse.json([buildGame({ id: 1 })])
            ),
            http.put(`${API}/me/favourites`, async ({ request }) => {
                saved.push(await request.json());
                return HttpResponse.json([]);
            })
        );
        show();
        act(() => holdFollowUp({ kind: "favourite", game }));
        expect(
            await screen.findByText(
                "Add Celeste to your favourites?",
                undefined,
                WAIT
            )
        ).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Add" }));
        await waitFor(() => expect(saved).toEqual([{ gameIds: [1, 7] }]));
        expect(
            await screen.findByText("Celeste is in your favourites")
        ).toBeInTheDocument();
    });

    it("opens the review of a game just finished", async () => {
        show();
        act(() => holdFollowUp({ kind: "review", game }));
        await userEvent.click(
            await screen.findByRole("button", { name: "Write a review" }, WAIT)
        );
        expect(review).toHaveBeenCalledWith(7);
    });

    it("opens a friend's review of it", async () => {
        show();
        act(() =>
            holdFollowUp({
                kind: "friend",
                game,
                friend: { username: "kestrel", reviewId: 5 },
            })
        );
        await screen.findByText(
            "kestrel reviewed Celeste too",
            undefined,
            WAIT
        );
        await userEvent.click(screen.getByRole("button", { name: "Read it" }));
        expect(screen.getByTestId("at")).toHaveTextContent("/game/7#review-5");
    });

    it("opens the picker on what to play next", async () => {
        show();
        act(() => holdFollowUp({ kind: "next", game }));
        await screen.findByText("What’s next?", undefined, WAIT);
        await userEvent.click(
            screen.getByRole("button", { name: "Pick a game" })
        );
        expect(
            await screen.findByRole("dialog", { name: "Pick your next game" })
        ).toBeInTheDocument();
    });

    it("waits for the save's own toast to go, and takes no for an answer", async () => {
        show();
        await userEvent.click(screen.getByRole("button", { name: "Save" }));
        act(() => holdFollowUp({ kind: "review", game }));
        await new Promise((resolve) => setTimeout(resolve, 1500));
        expect(screen.queryByText(/What did you think/)).toBeNull();

        await userEvent.click(
            screen.getByRole("button", { name: "Dismiss notification" })
        );
        await screen.findByText(
            "What did you think of Celeste?",
            undefined,
            WAIT
        );
        await userEvent.click(
            screen.getByRole("button", { name: "Dismiss notification" })
        );
        await waitFor(() =>
            expect(screen.queryByText(/What did you think/)).toBeNull()
        );
        expect(review).not.toHaveBeenCalled();
    });

    it("waits for an open popup to close", async () => {
        const dialog = document.createElement("div");
        dialog.setAttribute("aria-modal", "true");
        document.body.append(dialog);
        show();
        act(() => holdFollowUp({ kind: "review", game }));
        await new Promise((resolve) => setTimeout(resolve, 1500));
        expect(screen.queryByText(/What did you think/)).toBeNull();
        dialog.remove();
        expect(
            await screen.findByText(
                "What did you think of Celeste?",
                undefined,
                WAIT
            )
        ).toBeInTheDocument();
    });
});
