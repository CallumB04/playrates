import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../../../test/renderWithProviders";
import GiveawayCard from "./GiveawayCard";

const DAY = 86_400_000;
const state = vi.hoisted(() => ({
    event: null as unknown,
    mine: null as unknown,
}));
vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: { username: "dee" } }),
}));
vi.mock("../../../hooks/queries/useGiveaway", () => ({
    useGiveaway: () => ({ data: state.event }),
    useMyTickets: () => ({ data: state.mine }),
}));

const event = (days: number, drawnAt: string | null = null) => ({
    slug: "100-users-giveaway",
    name: "100 users giveaway",
    endsAt: new Date(Date.now() + days * DAY).toISOString(),
    giveaway: { entrants: 140, drawPrize: 20, invitePrize: 10, drawnAt },
});

beforeEach(() => {
    state.mine = { tickets: 3, friends: 2, rank: 1, excluded: false };
});

describe("GiveawayCard", () => {
    it("isn't there without a giveaway", () => {
        state.event = null;
        renderWithProviders(<GiveawayCard />);
        expect(screen.queryByRole("region")).not.toBeInTheDocument();
    });

    it("gives your tickets and how long is left, and its button opens your invite", () => {
        state.event = event(4.5);
        renderWithProviders(<GiveawayCard />);

        expect(screen.getByText("tickets").parentElement).toHaveTextContent(
            "3tickets"
        );
        expect(screen.getByText("Ends in 4 days")).toBeInTheDocument();
        expect(screen.queryByText(/140/)).not.toBeInTheDocument();
        for (const prize of ["£20", "£10"]) {
            expect(
                screen.getByRole("img", { name: `${prize} Steam gift card` })
            ).toBeInTheDocument();
        }
        expect(
            screen.getByRole("link", { name: "100 users giveaway" })
        ).toHaveAttribute("href", "/events/100-users-giveaway");
        expect(
            screen.getByRole("link", { name: "Invite friends for tickets" })
        ).toHaveAttribute("href", "/events/100-users-giveaway?invite=1");
    });

    it("offers no tickets to an account that isn't in the draw", () => {
        state.event = event(4.5);
        state.mine = { tickets: 1, friends: 0, rank: null, excluded: true };
        renderWithProviders(<GiveawayCard />);

        expect(screen.queryByText("ticket")).not.toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "See the giveaway" })
        ).toHaveAttribute("href", "/events/100-users-giveaway");
    });

    it("points at the winners once they're in, and stops asking for friends", () => {
        state.event = event(-1, new Date().toISOString());
        renderWithProviders(<GiveawayCard />);

        expect(screen.getByText("The winners are in")).toBeInTheDocument();
        expect(screen.getByText("See who won")).toBeInTheDocument();
        expect(screen.queryByText(/Invite/)).not.toBeInTheDocument();
    });
});
