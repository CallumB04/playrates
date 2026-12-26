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
    it("gives every report a row of its own, and handles it by itself", async () => {
        const handled: string[] = [];
        server.use(
            http.get(`${API}/admin/reports`, () =>
                HttpResponse.json({
                    data: [
                        report({ id: 1 }),
                        report({
                            id: 3,
                            details: "Posted it twice",
                            reporter: { username: "ana" },
                        }),
                    ],
                    meta: { total: 2, page: 1, limit: 25 },
                })
            ),
            http.patch(`${API}/admin/reports/:id`, ({ params }) => {
                handled.push(String(params.id));
                return new HttpResponse(null, { status: 204 });
            })
        );
        renderWithProviders(<ReportsPage />);

        const row = (await screen.findByText(/Posted it twice/)).closest("li")!;
        expect(screen.getAllByText("Buy coins here")).toHaveLength(2);
        expect(within(row).getByText(/from ana/)).toBeInTheDocument();
        await userEvent.click(
            within(row).getByRole("button", { name: "Mark handled" })
        );
        await waitFor(() => expect(handled).toEqual(["3"]));
    });
});
