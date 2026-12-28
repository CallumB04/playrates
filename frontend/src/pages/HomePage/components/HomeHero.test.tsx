import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../../test/msw/server";
import {
    buildGameLog,
    buildProfile,
    buildShelfEntry,
} from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import HomeHero from "./HomeHero";
// Loaded here, or its first load is timed as part of the test that opens it.
import "../../../components/pickNext/PickNextPopup";

vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

const API = "http://localhost:3000/api/v1";

const playing = (id: number, title: string, extra = {}) =>
    buildGameLog({
        id,
        gameId: id,
        status: "playing",
        playedStatus: null,
        rating: null,
        game: {
            ...buildGameLog().game!,
            id,
            title,
            coverUrl: `https://x.test/cover-${id}.jpg`,
            artworkUrl: `https://x.test/wide-${id}.jpg`,
            ...extra,
        },
    });
const witcher = { ...playing(1, "The Witcher 3"), rating: 9 };
const hades = playing(2, "Hades II", { artTone: "light" });

const base = {
    playing: [witcher, hades],
    backlog: 4,
    username: "kai",
    onUpdateLog: vi.fn(),
};

/** The hero's own ground: `dark` whatever the theme over dark art. */
const ground = () => screen.getByRole("region");

beforeEach(() => {
    window.localStorage.clear();
    server.use(
        http.get(`${API}/me/shelf`, () =>
            HttpResponse.json({
                data: [buildShelfEntry([playing(21, "Celeste")])],
                meta: { page: 1, limit: 8, total: 1 },
            })
        )
    );
});
afterEach(() => vi.clearAllMocks());

describe("HomeHero", () => {
    it("leads with the game touched last, its rating and a way to update it", async () => {
        renderWithProviders(<HomeHero {...base} />);
        const hero = screen.getByRole("region", { name: "The Witcher 3" });
        expect(
            within(hero).getByRole("link", { name: "The Witcher 3" })
        ).toHaveAttribute("href", "/game/1");
        expect(hero).toHaveTextContent("9/10");
        await userEvent.click(screen.getByRole("button", { name: "Update" }));
        expect(base.onUpdateLog).toHaveBeenCalledWith(witcher);
    });

    it("moves to another game on the go, and says which it's on", async () => {
        renderWithProviders(<HomeHero {...base} />);
        const covers = within(
            screen.getByRole("list", { name: "Games you’re playing" })
        );
        await userEvent.click(covers.getByRole("button", { name: "Hades II" }));
        expect(
            screen.getByRole("heading", { name: "Hades II" })
        ).toBeInTheDocument();
        expect(screen.getByText("Not rated yet")).toBeInTheDocument();
        expect(
            covers.getByRole("button", { name: "Hades II" })
        ).toHaveAttribute("aria-pressed", "true");
        // Choosing one stops it moving on.
        expect(
            screen.getByRole("button", { name: "Move through your games" })
        ).toBeInTheDocument();
    });

    it("moves with a swipe across, not with a scroll or from the screen's edge", () => {
        renderWithProviders(<HomeHero {...base} />);
        const swipe = (from: [number, number], to: [number, number]) => {
            const at = ([clientX, clientY]: [number, number]) => [
                { clientX, clientY },
            ];
            fireEvent.touchStart(ground(), { touches: at(from) });
            fireEvent.touchEnd(ground(), { changedTouches: at(to) });
        };
        swipe([300, 100], [260, 400]);
        swipe([10, 100], [200, 100]);
        expect(ground()).toHaveAccessibleName("The Witcher 3");
        swipe([300, 100], [180, 110]);
        expect(ground()).toHaveAccessibleName("Hades II");
        swipe([100, 100], [220, 100]);
        expect(ground()).toHaveAccessibleName("The Witcher 3");
    });

    it("keeps dark art's ground dark in either theme, and pale art's the page's", async () => {
        renderWithProviders(<HomeHero {...base} />);
        expect(ground()).toHaveClass("dark");
        await userEvent.click(screen.getByRole("button", { name: "Hades II" }));
        expect(ground()).not.toHaveClass("dark");
    });

    it("has nothing to move between, or to pause, with one game", () => {
        renderWithProviders(<HomeHero {...base} playing={[witcher]} />);
        expect(screen.queryByRole("list")).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: /through your games/ })
        ).not.toBeInTheDocument();
    });

    it("leads to the shelf for more games than fit", () => {
        const many = Array.from({ length: 15 }, (_, i) =>
            playing(i + 1, `Game ${i + 1}`)
        );
        renderWithProviders(<HomeHero {...base} playing={many} />);
        expect(
            screen.getByRole("link", { name: "5 more you’re playing" })
        ).toHaveAttribute("href", expect.stringMatching(/playing/));
        expect(screen.getAllByRole("button", { name: /^Game/ })).toHaveLength(
            10
        );
    });

    it("offers the picker beside a game only with a backlog to pick from", () => {
        const { unmount } = renderWithProviders(<HomeHero {...base} />);
        expect(
            screen.getByRole("button", { name: "Pick another game" })
        ).toBeInTheDocument();
        unmount();
        renderWithProviders(<HomeHero {...base} backlog={0} />);
        expect(
            screen.queryByRole("button", { name: "Pick another game" })
        ).not.toBeInTheDocument();
    });

    it("offers to pick from the backlog with nothing on the go", async () => {
        server.use(
            http.get(`${API}/me/pick`, () => HttpResponse.json({ data: [] })),
            http.get(`${API}/me/lists`, () => HttpResponse.json([])),
            http.get(`${API}/platforms/systems`, () =>
                HttpResponse.json({ data: [] })
            )
        );
        renderWithProviders(<HomeHero {...base} playing={[]} />);
        expect(
            await screen.findByRole("heading", {
                name: "You’re not playing anything",
            })
        ).toBeInTheDocument();
        expect(
            screen.getByText("4 games waiting in your backlog")
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole("button", { name: "Pick my next game" })
        );
        expect(
            await screen.findByRole("dialog", {
                name: "Let us pick your next game",
            })
        ).toBeInTheDocument();
    });

    it("leads to the library with nothing on the go and nothing waiting", () => {
        renderWithProviders(<HomeHero {...base} playing={[]} backlog={0} />);
        expect(
            screen.getByRole("heading", { name: "Start something new" })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Browse the library" })
        ).toHaveAttribute("href", "/library");
    });

    it("says nothing is on the go only once it knows", async () => {
        const { rerender } = renderWithProviders(
            <HomeHero {...base} playing={undefined} />
        );
        expect(screen.queryByRole("heading")).not.toBeInTheDocument();
        rerender(<HomeHero {...base} playing={[]} backlog={undefined} />);
        await waitFor(() =>
            expect(screen.queryByRole("heading")).not.toBeInTheDocument()
        );
    });
});
