import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../../../test/renderWithProviders";
import GiveawayCard from "./GiveawayCard";

const DAY = 86_400_000;
const state = vi.hoisted(() => ({
    event: null as unknown,
    mine: null as unknown,
    invite: vi.fn(),
}));
vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: { username: "dee" } }),
}));
vi.mock("../../../components/progress/useInviteFor", () => ({
    useInviteFor: () => ({ open: state.invite, sheet: null }),
}));
vi.mock("../../../hooks/queries/useGiveaway", () => ({
    useGiveaway: () => ({ data: state.event }),
    useMyTickets: () => ({ data: state.mine }),
}));

const event = (days: number, drawnAt: string | null = null) => ({
    slug: "100-users-giveaway",
    name: "100 users giveaway",
    endsAt: new Date(Date.now() + days * DAY).toISOString(),
    giveaway: { entrants: 140, drawnAt },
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

    it("gives your tickets, how many are in and how long is left", () => {
        state.event = event(4.5);
        renderWithProviders(<GiveawayCard />);

        expect(screen.getByText("You have 3 tickets")).toBeInTheDocument();
        expect(screen.getByText("140 people in")).toBeInTheDocument();
        expect(screen.getByText("Ends in 4 days")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "100 users giveaway" })
        ).toHaveAttribute("href", "/events/100-users-giveaway");
        fireEvent.click(
            screen.getByRole("button", { name: "Invite your friends" })
        );
        expect(state.invite).toHaveBeenCalled();
    });

    it("points at the winners once they're in, and stops asking for friends", () => {
        state.event = event(-1, new Date().toISOString());
        renderWithProviders(<GiveawayCard />);

        expect(screen.getByText("The winners are in")).toBeInTheDocument();
        expect(screen.getByText("See who won")).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
});
