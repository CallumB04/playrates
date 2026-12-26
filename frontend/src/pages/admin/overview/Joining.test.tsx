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
        render(welcome({ loggedEarly: 2 }));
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
        expect(screen.getByText(/2 more logged a game/)).toBeInTheDocument();
    });

    it("opens a member who stopped, with everything they pressed", async () => {
        server.use(
            http.get(`${API}/users/u1`, () =>
                HttpResponse.json({
                    id: "u1",
                    username: "sam",
                    avatarUrl: null,
                    accent: "lime",
                    isAdmin: false,
                    createdAt: "2026-12-25T01:00:00Z",
                    lastSeenAt: "2026-12-25T01:05:00Z",
                    onboardedAt: null,
                    online: false,
                    logCount: 0,
                    reviewCount: 0,
                    messageCount: 0,
                    friendCount: 0,
                    activeDayCount: 1,
                    activeDays: [],
                })
            ),
            http.get(`${API}/welcome/u1`, () =>
                HttpResponse.json({
                    joinedAt: "2026-12-25T01:00:00Z",
                    confirmedAt: "2026-12-25T01:00:00Z",
                    usernameAt: "2026-12-25T01:00:00Z",
                    finishedAt: null,
                    firstLogAt: null,
                    events: [
                        {
                            step: "games",
                            action: "open",
                            at: "2026-12-25T01:02:00Z",
                        },
                    ],
                    errors: [],
                })
            ),
            http.get(`${API}/activity`, () =>
                HttpResponse.json({ data: [], nextBefore: null })
            ),
            http.get(`${API}/email/messages`, () =>
                HttpResponse.json({ data: [], nextBefore: null })
            )
        );
        render(welcome());
        await userEvent.click(
            await screen.findByRole("button", { name: /sam/ })
        );
        const dialog = await screen.findByRole("dialog");
        expect(
            await within(dialog).findByText("Opened “Games they’ve played”")
        ).toBeInTheDocument();
        expect(within(dialog).getByText("Stopped here")).toBeInTheDocument();
    });

    it("says it starts with the next person to join, before anyone has", async () => {
        render(welcome({ since: null, joined: 0, stuck: [] }));
        expect(await screen.findByText(/Nothing yet/)).toBeInTheDocument();
    });
});
