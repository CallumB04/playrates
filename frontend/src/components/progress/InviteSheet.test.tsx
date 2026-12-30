import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { REFERRAL } from "@playrates/shared";
import { renderWithProviders } from "../../test/renderWithProviders";
import InviteSheet from "./InviteSheet";

const state = vi.hoisted(() => ({ offer: null as unknown }));
vi.mock("../../hooks/queries/useGiveaway", () => ({
    useTicketOffer: () => state.offer,
}));

beforeEach(() => {
    state.offer = null;
});

describe("InviteSheet", () => {
    it("says what a ticket could win while there's a giveaway, and only then", () => {
        state.offer = { giveaway: { drawPrize: 20 } };
        const { unmount } = renderWithProviders(
            <InviteSheet username="bee" onClose={() => {}} />
        );
        expect(
            screen.getByRole("dialog", { name: "Invite friends for tickets" })
        ).toHaveTextContent("a chance to win a £20 Steam gift card");
        expect(screen.getAllByText("1 ticket")).toHaveLength(2);
        unmount();

        state.offer = null;
        renderWithProviders(<InviteSheet username="bee" onClose={() => {}} />);
        expect(
            screen.getByRole("dialog", { name: "Invite friends" })
        ).not.toHaveTextContent(/ticket/i);
    });

    it("says what an invite is worth to each of you, from the rules", () => {
        renderWithProviders(<InviteSheet username="bee" onClose={() => {}} />);
        const you = screen.getByText("You get").parentElement!;
        expect(you).toHaveTextContent(`${REFERRAL.inviterXp} XP`);
        expect(you).toHaveTextContent(`${REFERRAL.inviterTokens} tokens`);
        const them = screen.getByText("They get").parentElement!;
        expect(them).toHaveTextContent(`${REFERRAL.welcomeXp} XP`);
        expect(them).toHaveTextContent(`${REFERRAL.welcomeTokens} tokens`);
    });

    // The Player card is shared from the profile; this is the link alone.
    it("hands over your link, and no picture", () => {
        renderWithProviders(<InviteSheet username="bee" onClose={() => {}} />);
        expect(screen.getByText("localhost:3000/?ref=bee")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Copy link" })
        ).toBeInTheDocument();
        expect(screen.queryByRole("img")).toBeNull();
        expect(
            screen.queryByRole("button", { name: "Download image" })
        ).toBeNull();
    });

    it("sends a friend to your profile when anyone may see it", () => {
        renderWithProviders(
            <InviteSheet username="bee" publicProfile onClose={() => {}} />
        );
        expect(
            screen.getByText("localhost:3000/user/bee?ref=bee")
        ).toBeInTheDocument();
    });
});
