import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { GameListDetail, Tier } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { buildGame } from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import TierBoard from "./TierBoard";

const API = "http://localhost:3000/api/v1";

const notify = vi.hoisted(() => vi.fn());
vi.mock("../../../contexts/NotificationContext", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNotify: () => notify,
}));

// A cover that changes row is drawn anew, and focus follows a frame later.
const focused = (name: string) =>
    waitFor(() => expect(screen.getByRole("button", { name })).toHaveFocus());

const entry = (id: number, title: string, tier: Tier | null) => ({
    game: buildGame({ id, title, slug: `game-${id}` }),
    rank: id,
    addedAt: "2026-12-01T00:00:00Z",
    tier,
});

const list: GameListDetail = {
    id: 7,
    name: "Indies",
    description: "",
    visibility: "everyone",
    colour: null,
    ranked: false,
    kind: "tier",
    gameCount: 3,
    voteCount: 0,
    votedByViewer: false,
    myReaction: null,
    reactions: [],
    covers: [],
    owner: { username: "devuser", avatarUrl: null, accent: "violet" },
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    coverGameIds: null,
    games: [
        entry(1, "Celeste", "s"),
        entry(2, "Hades", "b"),
        entry(3, "Outer Wilds", null),
    ],
};

let sent: { games: { gameId: number; tier: string | null }[] } | null;

beforeEach(() => {
    sent = null;
    notify.mockReset();
    server.use(
        http.put(`${API}/me/lists/7/tiers`, async ({ request }) => {
            sent = (await request.json()) as typeof sent;
            return HttpResponse.json(list);
        })
    );
});

const tier = (name: string) => screen.getByRole("list", { name });

describe("TierBoard", () => {
    it("shows each game in its tier, as a link for a visitor", () => {
        renderWithProviders(
            <TierBoard list={list} isOwner={false} onRemove={vi.fn()} />
        );
        expect(
            within(tier("S tier")).getByRole("link", { name: /Celeste/ })
        ).toHaveAttribute("href", "/game/1");
        expect(within(tier("B tier")).getByRole("link")).toHaveAttribute(
            "href",
            "/game/2"
        );
        expect(within(tier("Unplaced")).getByRole("link")).toHaveAttribute(
            "href",
            "/game/3"
        );
        expect(screen.queryByText(/Drag a cover/)).not.toBeInTheDocument();
    });

    it("moves a game to a tier from its sheet, and saves every placement", async () => {
        renderWithProviders(
            <TierBoard list={list} isOwner onRemove={vi.fn()} />
        );
        const user = userEvent.setup({ delay: null });

        await user.click(screen.getByRole("button", { name: "Outer Wilds" }));
        const sheet = screen.getByRole("dialog");
        expect(within(sheet).getByText("Unplaced in Indies")).toBeVisible();
        await user.click(within(sheet).getByRole("button", { name: "A tier" }));

        await waitFor(() => expect(sent).not.toBeNull());
        expect(sent!.games).toEqual([
            { gameId: 1, tier: "s" },
            { gameId: 3, tier: "a" },
            { gameId: 2, tier: "b" },
        ]);
        expect(
            screen.getByText("Outer Wilds moved to A tier, 1 of 1.")
        ).toBeInTheDocument();
    });

    it("marks the tier a game is in, and takes it out from the sheet", async () => {
        const onRemove = vi.fn();
        renderWithProviders(
            <TierBoard list={list} isOwner onRemove={onRemove} />
        );
        const user = userEvent.setup({ delay: null });

        await user.click(screen.getByRole("button", { name: "Celeste" }));
        const sheet = screen.getByRole("dialog");
        expect(
            within(sheet).getByRole("button", { name: "S tier" })
        ).toHaveAttribute("aria-pressed", "true");
        await user.click(
            within(sheet).getByRole("button", { name: /Remove from list/ })
        );
        expect(onRemove).toHaveBeenCalledWith(1);
    });

    it("lifts a game with Space, steps it down through an empty tier, and drops it", async () => {
        renderWithProviders(
            <TierBoard list={list} isOwner onRemove={vi.fn()} />
        );
        const user = userEvent.setup({ delay: null });

        screen.getByRole("button", { name: "Celeste" }).focus();
        await user.keyboard(" ");
        expect(
            screen.getByText(/Picked up Celeste, in S tier/)
        ).toBeInTheDocument();
        await user.keyboard("{ArrowDown}");
        expect(screen.getByText("A tier, 1 of 1.")).toBeInTheDocument();
        await focused("Celeste");
        await user.keyboard(" ");

        await waitFor(() => expect(sent).not.toBeNull());
        expect(sent!.games[0]).toEqual({ gameId: 1, tier: "a" });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("puts a lifted game back on Escape, saving nothing", async () => {
        renderWithProviders(
            <TierBoard list={list} isOwner onRemove={vi.fn()} />
        );
        const user = userEvent.setup({ delay: null });

        screen.getByRole("button", { name: "Hades" }).focus();
        await user.keyboard(" {ArrowUp}");
        await focused("Hades");
        await user.keyboard("{Escape}");

        expect(
            screen.getByText("Hades put back in B tier, 1 of 1.")
        ).toBeInTheDocument();
        expect(sent).toBeNull();
    });

    it("says so, and puts the game back, when a move doesn't save", async () => {
        server.use(
            http.put(`${API}/me/lists/7/tiers`, () =>
                HttpResponse.json({ error: { code: "x" } }, { status: 500 })
            )
        );
        renderWithProviders(
            <TierBoard list={list} isOwner onRemove={vi.fn()} />
        );
        const user = userEvent.setup({ delay: null });

        await user.click(screen.getByRole("button", { name: "Hades" }));
        await user.click(
            within(screen.getByRole("dialog")).getByRole("button", {
                name: "S tier",
            })
        );

        await waitFor(() =>
            expect(notify).toHaveBeenCalledWith(
                "Couldn’t save that move. Try again.",
                "error"
            )
        );
        await waitFor(() =>
            expect(
                within(tier("B tier")).getByRole("button", { name: "Hades" })
            ).toBeInTheDocument()
        );
    });
});
