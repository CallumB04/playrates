import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AdminWelcome } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import Joining from "./Joining";

const API = "http://localhost:3000/api/v1/admin";

type Step = AdminWelcome["steps"][number];
const step = (
    name: Step["step"],
    passed: number,
    how: Partial<Step> = {}
): Step => ({
    step: name,
    reached: passed,
    stopped: 0,
    skipped: 0,
    passed,
    ...how,
});

const welcome = (over: Partial<AdminWelcome> = {}): AdminWelcome => ({
    range: "30d",
    since: "2026-12-25T00:00:00Z",
    joined: 10,
    imported: 1,
    logged: 4,
    steps: [
        step("joined", 10),
        step("games", 8, { passedSkipping: 1, nothingToAsk: 2, byImport: 1 }),
        step("done", 4),
    ],
    stuck: [
        {
            person: {
                id: "u1",
                username: "sam",
                avatarUrl: null,
                accent: "lime",
            },
            step: "games",
            joinedAt: "2026-12-25T01:00:00Z",
        },
    ],
    ...over,
});

const render = (data: AdminWelcome) => {
    server.use(http.get(`${API}/welcome`, () => HttpResponse.json(data)));
    renderWithProviders(<Joining range="30d" />);
};

describe("Joining", () => {
    it("says how many got past each step, and how, as it's stepped through", async () => {
        render(welcome());
        const plot = await screen.findByRole("slider");
        expect(plot).toHaveAttribute(
            "aria-valuetext",
            "First game, 40%: 4 finished and logged a game, 4 got here without logging one"
        );
        plot.focus();
        await userEvent.keyboard("{ArrowLeft}");
        expect(plot).toHaveAttribute(
            "aria-valuetext",
            "Games, 80%: 4 completed, 1 skipped, 2 with nothing to do, 1 importing from Steam, 2 stopped here"
        );
        await userEvent.keyboard("{Home}");
        expect(plot).toHaveAttribute(
            "aria-valuetext",
            "Joined, 100%: 10 signed up"
        );
    });

    it("shows what happened at a step only while it's pointed at", async () => {
        render(welcome());
        const plot = await screen.findByRole("slider");
        expect(within(plot).queryByText("4 completed")).toBeNull();
        plot.focus();
        await userEvent.keyboard("{ArrowLeft}");
        expect(within(plot).getByText("4 completed")).toBeInTheDocument();
        expect(within(plot).getByText("2 stopped here")).toBeInTheDocument();
        await userEvent.tab();
        expect(within(plot).queryByText("4 completed")).toBeNull();
    });

    it("says so when no one had it in the period", async () => {
        render(welcome({ joined: 0, stuck: [] }));
        expect(
            await screen.findByText("No one had it in the last 30 days.")
        ).toBeInTheDocument();
    });
});
