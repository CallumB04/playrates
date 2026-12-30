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
        expect(screen.getByText("ticket").parentElement).toHaveTextContent(
            "1ticket"
        );
        unmount();

        state.offer = null;
        renderWithProviders(<InviteSheet username="bee" onClose={() => {}} />);
        expect(
            screen.getByRole("dialog", { name: "Invite friends" })
        ).not.toHaveTextContent(/ticket/i);
    });

    it("says what an invite is worth to you, from the rules, and not what they get", () => {
        renderWithProviders(<InviteSheet username="bee" onClose={() => {}} />);
        const sheet = screen.getByRole("dialog");
        expect(sheet).toHaveTextContent(`${REFERRAL.inviterXp} XP`);
        expect(sheet).toHaveTextContent(`${REFERRAL.inviterTokens} tokens`);
        expect(sheet).not.toHaveTextContent(`${REFERRAL.welcomeXp} XP`);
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
