import { beforeAll, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { buildFriendEdge, buildProfile } from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import FriendsView from "./FriendsView";

// The same user each render, as AuthContext gives it.
const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../../contexts/AuthContext", () => ({ useAuth: () => auth }));
auth.user = buildProfile({ username: "devuser" });

describe("FriendsView", () => {
    // Loaded on the press in the app. Here first, as on a busy machine that
    // alone outlasted the wait below.
    beforeAll(() => import("../../../components/progress/InviteSheet"), 60_000);

    it("asks you to invite people when you have no friends yet", async () => {
        renderWithProviders(
            <FriendsView edges={[]} isLoading={false} isOwner />
        );
        expect(
            screen.getByText(
                "Invite people you know, or find some who rate like you."
            )
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Find people" })
        ).toHaveAttribute("href", "/people");

        await userEvent.click(
            screen.getByRole("button", { name: "Invite friends" })
        );
        expect(
            await screen.findByRole("dialog", { name: /Invite friends/ })
        ).toBeInTheDocument();
    });

    it("keeps a way to invite more beside a list of friends", () => {
        renderWithProviders(
            <FriendsView
                edges={[buildFriendEdge()]}
                isLoading={false}
                isOwner
            />
        );
        expect(
            screen.getByRole("button", { name: "Invite friends" })
        ).toBeInTheDocument();
    });

    it("offers nothing on someone else's", () => {
        renderWithProviders(
            <FriendsView edges={[]} isLoading={false} isOwner={false} />
        );
        expect(screen.getByText("No friends yet")).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Invite friends" })
        ).toBeNull();
    });

    it("shows a few of the requests you've sent, and the rest on a press", async () => {
        const sent = ["ana", "bee", "cal", "dot", "eve"].map((username) =>
            buildFriendEdge({
                status: "request-sent",
                user: { ...buildFriendEdge().user, id: username, username },
            })
        );
        renderWithProviders(
            <FriendsView edges={sent} isLoading={false} isOwner />
        );
        expect(
            screen.getAllByRole("button", { name: /^Cancel your request/ })
        ).toHaveLength(3);

        await userEvent.click(
            screen.getByRole("button", { name: "See all 5" })
        );
        const dialog = await screen.findByRole("dialog", {
            name: "Requests you’ve sent",
        });
        expect(
            within(dialog).getAllByRole("button", {
                name: /^Cancel your request/,
            })
        ).toHaveLength(5);
    });
});
