import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AdminFeedback } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import FeedbackPage from "./FeedbackPage";

const API = "http://localhost:3000/api/v1";

const item: AdminFeedback = {
    id: 7,
    from: { username: "bee", avatarUrl: null, accent: "violet" },
    rating: 2,
    kind: "problem",
    message: "The stars went back to empty",
    page: "/library",
    createdAt: new Date().toISOString(),
    readAt: null,
};

const open = (items: AdminFeedback[]) => {
    const marked: unknown[] = [];
    const asked: string[] = [];
    let waiting = items;
    server.use(
        http.get(`${API}/admin/feedback/summary`, () =>
            HttpResponse.json({
                average: 4.25,
                people: 8,
                scores: [0, 1, 0, 3, 4],
                trend: [
                    { at: "2026-12-07T00:00:00Z", average: 4, people: 5 },
                    { at: "2026-12-14T00:00:00Z", average: 4.25, people: 8 },
                ],
            })
        ),
        http.get(`${API}/admin/feedback`, ({ request }) => {
            asked.push(new URL(request.url).search);
            return HttpResponse.json({
                data: waiting,
                meta: { page: 1, limit: 25, total: waiting.length },
            });
        }),
        http.patch(`${API}/admin/feedback/:id`, async ({ request, params }) => {
            marked.push({
                id: params.id,
                ...((await request.json()) as object),
            });
            waiting = [];
            return new HttpResponse(null, { status: 204 });
        })
    );
    renderWithProviders(<FeedbackPage />);
    return { marked, asked };
};

describe("FeedbackPage", () => {
    it("shows the average, and who said what from where", async () => {
        open([item]);
        expect(await screen.findByText("4.3")).toBeInTheDocument();
        expect(await screen.findByText(item.message!)).toBeInTheDocument();
        expect(screen.getByText("2/5")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "/library" })).toHaveAttribute(
            "href",
            "/library"
        );
    });

    it("takes a piece off the list once it's read", async () => {
        const { marked } = open([item]);
        await userEvent.click(
            await screen.findByRole("button", {
                name: "Mark bee’s feedback as read",
            })
        );
        expect(await screen.findByText("All read")).toBeInTheDocument();
        expect(marked).toEqual([{ id: "7", read: true }]);
    });

    it("asks for one kind, or for what's been read", async () => {
        const { asked } = open([item]);
        await screen.findByText(item.message!);
        await userEvent.click(screen.getByRole("radio", { name: "Read" }));
        await waitFor(() => expect(asked.at(-1)).toContain("show=read"));
        await userEvent.click(
            screen.getByRole("button", { name: /Filter by kind/ })
        );
        await userEvent.click(screen.getByRole("option", { name: "Idea" }));
        await waitFor(() => expect(asked.at(-1)).toContain("kind=idea"));
    });
});
