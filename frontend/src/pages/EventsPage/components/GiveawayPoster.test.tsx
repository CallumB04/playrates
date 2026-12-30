import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { EventSummary } from "@playrates/shared";
import { renderWithProviders } from "../../../test/renderWithProviders";
import GiveawayPoster from "./GiveawayPoster";

const state = vi.hoisted(() => ({
    user: null as unknown,
    mine: null as { tickets: number; excluded: boolean } | null,
}));
vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: state.user }),
}));
vi.mock("../../../hooks/queries/useGiveaway", () => ({
    useMyTickets: () => ({ data: state.mine }),
    useTicketOffer: () => (state.mine && !state.mine.excluded ? {} : null),
}));

const event = {
    slug: "100-users-giveaway",
    name: "100 users giveaway",
    timing: "live",
    endsAt: new Date(Date.now() + 4.5 * 86_400_000).toISOString(),
    giveaway: { drawPrize: 20, invitePrize: 10 },
} as unknown as EventSummary;

beforeEach(() => {
    state.user = { username: "dee" };
    state.mine = { tickets: 3, excluded: false };
});

describe("GiveawayPoster", () => {
    it("shows both prizes, how many tickets you have and how long is left", () => {
        renderWithProviders(<GiveawayPoster event={event} />);

        for (const prize of ["£20", "£10"]) {
            expect(
                screen.getByRole("img", { name: `${prize} Steam gift card` })
            ).toBeInTheDocument();
        }
        expect(screen.getByText("You have 3 tickets")).toBeInTheDocument();
        expect(screen.getByText("Ends in 4 days")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Invite friends for tickets" })
        ).toHaveAttribute("href", "/events/100-users-giveaway?invite=1");
    });

    it("counts no tickets for a visitor, or for an account that isn't in the draw", () => {
        state.mine = { tickets: 1, excluded: true };
        const { unmount } = renderWithProviders(
            <GiveawayPoster event={event} />
        );
        expect(screen.queryByText(/You have/)).not.toBeInTheDocument();
        unmount();

        state.user = null;
        state.mine = null;
        renderWithProviders(<GiveawayPoster event={event} />);
        expect(screen.queryByText(/You have/)).not.toBeInTheDocument();
        expect(
            screen.queryByRole("link", { name: "Invite friends for tickets" })
        ).not.toBeInTheDocument();
    });
});
