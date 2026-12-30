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
    user: null as null | { id: string; username: string; accent: string },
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
    drawPrize: 20,
    invitePrize: 10,
    entrants: 140,
    tickets: null,
    drawnAt: null,
    winners: { draw: null, invites: [] },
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
        tickets: 171,
        winners: {
            draw: { person: person("bo", false), friends: 0 },
            invites: [{ person: person("ana"), friends: 6 }],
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
        expect(
            screen.getByRole("region", { name: "140 people entered" })
        ).toBeInTheDocument();
        // One by the count and one at the top, and only one is ever on show.
        expect(
            screen.getAllByRole("timer", {
                name: /^Ends in 12 days, 1[12] hours/,
            })
        ).toHaveLength(2);
        expect(state.invite).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Join PlayRates" }));
        expect(state.signup).toHaveBeenCalled();
    });

    it("gives your tickets and your place", () => {
        state.user = { id: "u-1", username: "dee", accent: "violet" };
        state.mine = {
            tickets: 2,
            friends: 1,
            rank: 14,
            place: 16,
            excluded: false,
        };
        show(giveaway());

        expect(screen.getByText("tickets").parentElement).toHaveTextContent(
            "2tickets"
        );
        const board = screen.getByRole("region", {
            name: "Most friends invited",
        });
        expect(within(board).getByText("You").closest("li")).toHaveTextContent(
            /^14.*You1 friend/
        );
        expect(within(board).getByText("Private profile")).toBeInTheDocument();
    });

    it("knows your line from someone's you're level with", () => {
        state.user = { id: "u-1", username: "dee", accent: "violet" };
        state.mine = {
            tickets: 7,
            friends: 6,
            rank: 1,
            place: 2,
            excluded: false,
        };
        const row = { rank: 1, friends: 6 };
        show(
            giveaway({
                board: [
                    { ...row, person: person("ana") },
                    { ...row, person: person("dee") },
                ],
            })
        );
        expect(screen.getAllByText("You")).toHaveLength(1);
        expect(screen.getByRole("link", { name: "ana" })).toBeInTheDocument();
    });

    it("says so to an account that isn't in the draw, and keeps its place", () => {
        state.user = { id: "u-1", username: "kat", accent: "violet" };
        state.mine = {
            tickets: 4,
            friends: 3,
            rank: 3,
            place: 3,
            excluded: true,
        };
        show(giveaway());
        expect(
            screen.getByText("This account isn’t in the random draw.")
        ).toBeInTheDocument();
        expect(screen.getByText("You").closest("li")).toHaveTextContent("3");
        expect(
            screen.getByRole("button", { name: "Invite friends" })
        ).toBeInTheDocument();
    });

    it("opens on the invite the first time, and never again", () => {
        state.user = { id: "u-1", username: "dee", accent: "violet" };
        show(giveaway()).unmount();
        expect(state.invite).toHaveBeenCalledTimes(1);
        show(giveaway());
        expect(state.invite).toHaveBeenCalledTimes(1);
    });

    it("opens on it for each member of a shared browser", () => {
        state.user = { id: "u-1", username: "dee", accent: "violet" };
        show(giveaway()).unmount();
        state.user = { id: "u-2", username: "kit", accent: "violet" };
        show(giveaway());
        expect(state.invite).toHaveBeenCalledTimes(2);
    });

    it("opens the invite for whoever pressed a button for it, every time", () => {
        localStorage.setItem("pr_giveaway_invite:g:u-1", "1");
        state.user = { id: "u-1", username: "dee", accent: "violet" };
        show(giveaway(), undefined, "/events/g?invite");
        expect(state.invite).toHaveBeenCalledTimes(1);
    });

    it("has the rules a press away", () => {
        show(giveaway());
        fireEvent.click(screen.getByRole("button", { name: "Rules" }));
        expect(
            screen.getByRole("dialog", { name: "Giveaway rules" })
        ).toHaveTextContent("£20");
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
        expect(
            screen.getByRole("region", { name: "Picked at random" })
        ).toHaveTextContent("boOut of 140 people");
        expect(
            screen.queryByRole("link", { name: "bo" })
        ).not.toBeInTheDocument();
        expect(screen.getAllByRole("link", { name: "ana" })[0]).toHaveAttribute(
            "href",
            "/user/ana"
        );
        unmount();
    });

    it("gives both of two who were level their card", () => {
        const both = [person("ana"), person("cy")].map((p) => ({
            person: p,
            friends: 6,
        }));
        const g = drawn();
        show(
            { ...g, winners: { ...g.winners, invites: both } },
            iso(-20)
        ).unmount();
        localStorage.setItem(`pr_wheel:${DRAWN_AT}`, "1");
        show({ ...g, winners: { ...g.winners, invites: both } }, iso(-20));

        const section = screen.getByRole("region", {
            name: "Most friends invited",
        });
        expect(section).toHaveTextContent(
            "they get a £10 Steam gift card each"
        );
        for (const name of ["ana", "cy"]) {
            expect(
                within(section).getByRole("link", { name })
            ).toBeInTheDocument();
        }
    });

    it("keeps the leaderboard to its first three", () => {
        localStorage.setItem(`pr_wheel:${DRAWN_AT}`, "1");
        state.user = { id: "u-1", username: "dee", accent: "violet" };
        state.mine = {
            tickets: 2,
            friends: 1,
            rank: 4,
            place: 4,
            excluded: false,
        };
        const board = ["ana", "bo", "cy", "dee", "eve"].map((name, i) => ({
            rank: i + 1,
            friends: 9 - i,
            person: person(name),
        }));
        show({ ...drawn(), board }, iso(-20));
        const top = screen.getByRole("region", {
            name: "Top 3 for friends invited",
        });
        expect(within(top).getAllByRole("listitem")).toHaveLength(3);
        expect(within(top).queryByText("You")).not.toBeInTheDocument();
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
