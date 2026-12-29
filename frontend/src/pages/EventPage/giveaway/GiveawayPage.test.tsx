import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type {
    EventDetail,
    GiveawayDetail,
    GiveawayPerson,
    GiveawayStanding,
} from "@playrates/shared";
import { renderWithProviders } from "../../../test/renderWithProviders";
import GiveawayPage from "./GiveawayPage";

const state = vi.hoisted(() => ({
    user: null as null | { username: string; accent: string },
    mine: null as GiveawayStanding | null,
    signup: vi.fn(),
    invite: vi.fn(),
}));
vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: state.user }),
}));
vi.mock("../../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: state.signup }),
}));
vi.mock("../../../components/progress/useInviteFor", () => ({
    useInviteFor: () => ({ open: state.invite, sheet: null }),
}));
vi.mock("../../../hooks/queries/useGiveaway", () => ({
    useMyTickets: () => ({ data: state.mine }),
}));

const DAY = 86_400_000;
const iso = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const person = (username: string | null, open = true): GiveawayPerson => ({
    username,
    avatarUrl: null,
    accent: "violet",
    open,
});

const giveaway = (extra: Partial<GiveawayDetail> = {}): GiveawayDetail => ({
    drawPrize: 25,
    invitePrize: 20,
    goal: 250,
    members: 142,
    entrants: 140,
    tickets: 171,
    drawnAt: null,
    winners: { draw: null, invites: null },
    board: [
        { rank: 1, friends: 6, person: person("ana") },
        { rank: 2, friends: 4, person: null },
    ],
    faces: [],
    ...extra,
});

const show = (g: GiveawayDetail, endsAt = iso(12.5), route = "/events/g") => {
    const event = {
        id: 5,
        slug: "g",
        kind: "giveaway",
        name: "100 users giveaway",
        startsAt: iso(-10),
        endsAt,
        giveaway: g,
    } as unknown as EventDetail;
    return renderWithProviders(<GiveawayPage event={event} giveaway={g} />, {
        route,
    });
};

const DRAWN_AT = iso(-0.1);
const drawn = () =>
    giveaway({
        drawnAt: DRAWN_AT,
        winners: {
            draw: { person: person("bo", false), friends: 0 },
            invites: { person: person("ana"), friends: 6 },
        },
    });

beforeEach(() => {
    state.user = null;
    state.mine = null;
    state.signup.mockClear();
    state.invite.mockClear();
    localStorage.clear();
});

describe("a giveaway that's on", () => {
    it("tells a visitor what's in it and asks them to join", () => {
        show(giveaway());

        expect(screen.getByText(/Ends in 12 days/)).toBeInTheDocument();
        expect(screen.getByText(/with/)).toHaveTextContent(
            "140 people in, with 171 tickets between them."
        );
        fireEvent.click(screen.getByRole("button", { name: "Join PlayRates" }));
        expect(state.signup).toHaveBeenCalled();
    });

    it("says how many of the tickets are yours, and your place", () => {
        state.user = { username: "dee", accent: "violet" };
        state.mine = { tickets: 2, friends: 1, rank: 14, excluded: false };
        show(giveaway());

        expect(screen.getByText(/You have/)).toHaveTextContent(
            "You have 2 tickets out of 171. Each one is a chance to win."
        );
        const board = screen.getByRole("region", {
            name: "Most friends invited",
        });
        expect(within(board).getByText("You").closest("li")).toHaveTextContent(
            /^14.*You1 friend/
        );
        expect(within(board).getByText("Private profile")).toBeInTheDocument();
    });

    it("says so to an account that can't win", () => {
        state.user = { username: "cal", accent: "violet" };
        state.mine = { tickets: 4, friends: 3, rank: null, excluded: true };
        show(giveaway());
        expect(screen.getByText("This account can’t win.")).toBeInTheDocument();
    });

    it("opens the invite for someone sent by an email's button", () => {
        state.user = { username: "dee", accent: "violet" };
        show(giveaway(), undefined, "/events/g?invite");
        expect(state.invite).toHaveBeenCalledTimes(1);
    });

    it("has the rules a press away", () => {
        show(giveaway());
        fireEvent.click(screen.getByRole("button", { name: "Rules" }));
        expect(
            screen.getByRole("dialog", { name: "Giveaway rules" })
        ).toHaveTextContent("£25");
    });

    it("unlocks the surprise at the goal", () => {
        show(giveaway({ members: 250 }));
        expect(
            screen.getByRole("heading", { name: /We hit 250 members/ })
        ).toBeInTheDocument();
    });

    it("says when nobody has invited anyone", () => {
        show(giveaway({ board: [] }));
        expect(
            screen.getByText("No one’s invited a friend yet.")
        ).toBeInTheDocument();
    });
});

describe("a giveaway that's over", () => {
    it("opens on the wheel once, then on the winners", () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        try {
            const first = show(drawn(), iso(-0.1));
            const wheel = screen.getByRole("dialog");
            expect(wheel).toHaveTextContent("Picking a winner");
            expect(wheel).not.toHaveTextContent("bo won");

            act(() => void vi.advanceTimersByTime(7500));
            expect(wheel).toHaveTextContent("bo won");
            fireEvent.click(
                screen.getByRole("button", { name: "See the results" })
            );
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
            first.unmount();

            show(drawn(), iso(-0.1));
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
            fireEvent.click(
                screen.getByRole("button", { name: "Watch the spin again" })
            );
            expect(screen.getByRole("dialog")).toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    it("names a private winner without a way to their profile", () => {
        const { unmount } = show(drawn(), iso(-20));
        fireEvent.click(screen.getByRole("button", { name: "Skip" }));
        expect(screen.getByRole("heading", { name: "bo" })).toBeInTheDocument();
        expect(
            screen.queryByRole("link", { name: "bo" })
        ).not.toBeInTheDocument();
        expect(screen.getAllByRole("link", { name: "ana" })[0]).toHaveAttribute(
            "href",
            "/user/ana"
        );
        unmount();
    });

    it("says it's picking until the winners are in", () => {
        show(giveaway(), iso(-0.01));
        expect(
            screen.getByText(/We’re picking the winners now/)
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Watch the spin again" })
        ).not.toBeInTheDocument();
    });
});
