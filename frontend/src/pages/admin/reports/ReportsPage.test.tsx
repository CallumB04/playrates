import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AdminReport } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import ReportsPage from "./ReportsPage";

const API = "http://localhost:3000/api/v1";

const report = (over: Partial<AdminReport>): AdminReport => ({
    id: 1,
    targetType: "message",
    targetId: "7",
    reason: "spam",
    details: null,
    status: "open",
    createdAt: "2026-12-20T12:00:00Z",
    resolvedAt: null,
    reporter: { username: "bee" },
    target: {
        label: "Buy coins here",
        href: "/community/thread/7",
        author: "sam",
    },
    otherReports: 1,
    ...over,
});

describe("ReportsPage", () => {
    it("gathers the reports about one thing, and handles them together", async () => {
        const handled: string[] = [];
        server.use(
            http.get(`${API}/admin/reports`, () =>
                HttpResponse.json({
                    data: [
                        report({ id: 1 }),
                        report({
                            id: 2,
                            targetId: "9",
                            otherReports: 0,
                            target: null,
                        }),
                        report({
                            id: 3,
                            details: "Posted it twice",
                            reporter: { username: "ana" },
                        }),
                    ],
                    meta: { total: 3, page: 1, limit: 25 },
                })
            ),
            http.patch(`${API}/admin/reports/:id`, ({ params }) => {
                handled.push(String(params.id));
                return new HttpResponse(null, { status: 204 });
            })
        );
        renderWithProviders(<ReportsPage />);

        const row = (await screen.findByText("2 reports")).closest("li")!;
        expect(screen.getAllByText("Buy coins here")).toHaveLength(1);
        expect(within(row).getByText(/from ana/)).toBeInTheDocument();
        expect(within(row).getByText(/Posted it twice/)).toBeInTheDocument();
        expect(within(row).queryByText(/more open/)).not.toBeInTheDocument();

        await userEvent.click(
            within(row).getByRole("button", { name: "Mark all handled" })
        );
        await waitFor(() => expect(handled).toEqual(["1", "3"]));
    });
});
