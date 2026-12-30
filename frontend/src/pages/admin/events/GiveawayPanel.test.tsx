import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type {
    AdminGiveaway,
    EventDetail,
    GiveawaySummary,
} from "@playrates/shared";
import * as api from "../../../api";
import { renderWithProviders } from "../../../test/renderWithProviders";
import GiveawayPanel from "./GiveawayPanel";

vi.mock("../../../api", async (original) => ({
    ...(await original<typeof api>()),
    fetchAdminGiveaway: vi.fn(),
    announceGiveaway: vi.fn(),
    redrawGiveaway: vi.fn(),
    setGiveawayExcluded: vi.fn(),
    setGiveawayNamed: vi.fn(),
}));

const DAY = 86_400_000;
const iso = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const data = (extra: Partial<AdminGiveaway> = {}): AdminGiveaway => ({
    tickets: 171,
    excluded: [{ username: "calbgyn", prizes: ["draw", "invites"] }],
    winners: [],
    announcedAt: null,
    newsSubscribers: 45,
    toNotify: 104,
    email: {
        subject: "You have a ticket to our 100 users giveaway",
        html: "<p>Hello</p>",
    },
    ...extra,
});
const winner = (redrawFrom: string) => ({
    id: 8,
    prize: "draw" as const,
    username: "bo",
    tickets: 3,
    friends: 2,
    named: true,
    drawnAt: iso(-3),
    replacedAt: null,
    redrawFrom,
});

const show = (view: AdminGiveaway, drawnAt: string | null = null) => {
    vi.mocked(api.fetchAdminGiveaway).mockResolvedValue(view);
    return renderWithProviders(
        <GiveawayPanel
            event={
                {
                    id: 5,
                    name: "100 users giveaway",
                    slug: "100-users-giveaway",
                    startsAt: iso(-1),
                    endsAt: iso(drawnAt ? -3 : 10),
                    publishedAt: iso(-1),
                    timing: drawnAt ? "past" : "live",
                } as EventDetail
            }
            giveaway={
                {
                    drawPrize: 20,
                    invitePrize: 10,
                    entrants: 140,
                    tickets: null,
                    drawnAt,
                    winners: { draw: null, invites: [] },
                } satisfies GiveawaySummary
            }
        />
    );
};

beforeEach(() => vi.clearAllMocks());

describe("GiveawayPanel", () => {
    it("asks before telling everyone, saying how many get the email", async () => {
        vi.mocked(api.announceGiveaway).mockResolvedValue(
            data({ announcedAt: iso(0) })
        );
        show(data());

        fireEvent.click(
            await screen.findByRole("button", { name: "Tell everyone" })
        );
        expect(api.announceGiveaway).not.toHaveBeenCalled();
        const popup = screen.getByRole("dialog");
        expect(popup).toHaveTextContent(
            "104 members get the notification and 45 get the email"
        );
        fireEvent.click(
            screen.getAllByRole("button", { name: "Tell everyone" }).at(-1)!
        );
        await waitFor(() =>
            expect(api.announceGiveaway).toHaveBeenCalledWith(5)
        );
        expect(await screen.findByText(/^Announced/)).toBeInTheDocument();
    });

    it("shows what goes out, who gets it and what follows by itself", async () => {
        show(data());

        expect(
            await screen.findByText("104 members, everyone in the draw")
        ).toBeInTheDocument();
        expect(
            screen.getByText("You have a free ticket in our 100 users giveaway")
        ).toBeInTheDocument();
        expect(
            screen.getByText("45 members with news emails on")
        ).toBeInTheDocument();
        const email = screen.getByTitle("The email");
        expect(email).toHaveAttribute("srcdoc", "<p>Hello</p>");
        expect(email).toHaveAttribute("sandbox", "");
        // Ten days left: the two-week reminder has gone by.
        expect(screen.queryByText(/^Two weeks left/)).not.toBeInTheDocument();
        expect(screen.getAllByText(/Notification and email$/)).toHaveLength(2);
        expect(screen.getByText(/^The winners are picked/)).toBeInTheDocument();
    });

    it("has nothing left to send once everyone's been told", async () => {
        show(data({ announcedAt: iso(0), email: null }));
        expect(await screen.findByText(/^Announced/)).toBeInTheDocument();
        expect(screen.queryByText("What goes out")).not.toBeInTheDocument();
    });

    it("leaves an account out by username, and lets one back in", async () => {
        vi.mocked(api.setGiveawayExcluded).mockResolvedValue(
            data({ excluded: [{ username: "bo", prizes: ["draw"] }] })
        );
        show(data());

        fireEvent.change(await screen.findByLabelText("Username"), {
            target: { value: " bo " },
        });
        fireEvent.click(screen.getByRole("button", { name: "Add" }));
        fireEvent.click(
            await screen.findByRole("button", { name: "Let bo win" })
        );

        await waitFor(() =>
            expect(vi.mocked(api.setGiveawayExcluded).mock.calls).toEqual([
                [5, "bo", ["draw", "invites"]],
                [5, "bo", []],
            ])
        );
    });

    it("holds back picking again until the winner has had their week", async () => {
        show(data({ winners: [winner(iso(4))] }), iso(-3));
        expect(
            await screen.findByRole("button", { name: /^Pick again from/ })
        ).toBeDisabled();
    });

    it("picks again after asking", async () => {
        vi.mocked(api.redrawGiveaway).mockResolvedValue(data());
        show(data({ winners: [winner(iso(-1))] }), iso(-8));

        fireEvent.click(
            await screen.findByRole("button", { name: "Pick again" })
        );
        expect(api.redrawGiveaway).not.toHaveBeenCalled();
        fireEvent.click(
            screen.getAllByRole("button", { name: "Pick again" }).at(-1)!
        );
        await waitFor(() =>
            expect(api.redrawGiveaway).toHaveBeenCalledWith(5, 8)
        );
    });
});
