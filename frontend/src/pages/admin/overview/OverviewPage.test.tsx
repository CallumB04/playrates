import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AdminOverview, AdminStaying } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import OverviewPage from "./OverviewPage";

const figure = (current: number) => ({ current, previous: 0, change: null });
const overview: AdminOverview = {
    range: "30d",
    bucket: "day",
    from: "2026-12-27",
    to: "2026-12-28",
    totals: {
        users: 104,
        onboarded: 0,
        logs: 0,
        reviews: 0,
        threads: 0,
        messages: 0,
        games: 38_000,
        friendships: 0,
        online: 0,
        dau: 0,
        wau: 49,
        mau: 0,
    },
    period: {
        signups: figure(0),
        logs: figure(261),
        reviews: figure(0),
        threads: figure(0),
        messages: figure(0),
    },
    activeWeek: figure(49),
    series: [],
};
const nobody = {
    joined: 0,
    onboarded: 0,
    loggedThree: 0,
    backWeek: { of: 0, back: 0 },
    backMonth: { of: 0, back: 0 },
};
const staying: AdminStaying = {
    range: "30d",
    current: nobody,
    previous: nobody,
    invited: nobody,
    curve: [],
};

const open = (over: Record<string, object> = {}) => {
    const asked: string[] = [];
    const answers: Record<string, object> = {
        overview,
        staying,
        attention: {
            reports: 0,
            serverErrors: 0,
            clientErrors: 0,
            patchNotes: 0,
        },
        glance: {
            emails: { sent: 4, capped: 0, failed: 0 },
            announcement: null,
            wrapped: null,
        },
        health: {
            checkedAt: "2026-12-28T12:00:00Z",
            database: { ok: true, latencyMs: 4, error: null, size: null },
            igdb: { configured: true, todayRequests: 0, todayFailures: 0 },
            errors: { last24h: 0, lastAt: null },
        },
        onboarding: { results: [], journeys: {}, typicalSeconds: null },
        ...over,
    };
    server.use(
        http.get("http://localhost:3000/api/v1/admin/*", ({ request }) => {
            const what = new URL(request.url).pathname.split("/").at(-1)!;
            asked.push(what);
            const answer = answers[what];
            return answer
                ? HttpResponse.json(answer)
                : new HttpResponse(null, { status: 404 });
        })
    );
    renderWithProviders(<OverviewPage />);
    return asked;
};

describe("OverviewPage", () => {
    it("takes each other view's best figure to where it comes from, asking once for each thing", async () => {
        const asked = open();
        await waitFor(() =>
            expect(
                screen.getByRole("link", { name: "Open emails" }).parentElement
            ).toHaveTextContent("4of 80 in 24 hours")
        );
        expect(
            screen.getByRole("link", { name: "Open database" })
        ).toHaveAttribute("href", "/admin/health");
        expect(
            screen.getByRole("link", { name: "Open catalogue" })
        ).toHaveAttribute("href", "/admin/games");
        expect(
            screen.getByRole("link", { name: "Onboarding" })
        ).toHaveAttribute("href", "/admin/onboarding");
        expect(
            screen.getByText("No one joined in the last 30 days.")
        ).toBeInTheDocument();
        expect([...asked].sort()).toEqual([
            "attention",
            "glance",
            "health",
            "onboarding",
            "overview",
            "staying",
        ]);
    });

    it("has Wrapped among them in its season, but not while it waits at the top", async () => {
        const wrapped = {
            year: 2026,
            open: true,
            published: true,
            opened: 12,
        };
        open({
            glance: {
                emails: { sent: 4, capped: 0, failed: 0 },
                announcement: null,
                wrapped,
            },
        });
        expect(
            await screen.findByRole("link", { name: "Open wrapped 2026" })
        ).toHaveAttribute("href", "/admin/announcements?view=wrapped");
        expect(
            screen.queryByRole("link", { name: "Open catalogue" })
        ).toBeNull();
    });

    it("opens whether people stay from the figure for it", async () => {
        open();
        await userEvent.click(
            await screen.findByRole("button", {
                name: "Open back after a week",
            })
        );
        expect(
            await screen.findByRole("dialog", { name: /Do people stay/ })
        ).toBeInTheDocument();
    });
});
