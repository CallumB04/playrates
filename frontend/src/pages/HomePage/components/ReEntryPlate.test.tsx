import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { GameLogSummary } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import {
    buildGame,
    buildGameLog,
    buildProfile,
    buildShelfEntry,
} from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import ReEntryPlate, { ReEntrySkeleton } from "./ReEntryPlate";

vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

const API = "http://localhost:3000/api/v1";

const base = {
    username: "devuser",
    displayName: "Kai",
    playing: [],
    yearLogs: [],
    yearStats: undefined,
    trending: [],
    onUpdateLog: vi.fn(),
};

const backlogTop = buildGameLog({
    id: 21,
    status: "backlog",
    playedStatus: null,
    rating: null,
    hype: 4,
});

const backlogNext = buildGameLog({
    id: 22,
    gameId: 2,
    status: "backlog",
    playedStatus: null,
    rating: null,
    hype: null,
    game: { ...buildGameLog().game!, id: 2, title: "Hades II" },
});

let backlog = [buildShelfEntry([backlogTop])];
let logged: GameLogSummary[] = [];
let sent: { method: string; url: string; body: unknown }[] = [];

beforeEach(() => {
    backlog = [buildShelfEntry([backlogTop]), buildShelfEntry([backlogNext])];
    logged = [];
    sent = [];
    const record = async ({ request }: { request: Request }) => {
        sent.push({
            method: request.method,
            url: request.url,
            body: await request.json(),
        });
        return HttpResponse.json(buildGameLog());
    };
    server.use(
        http.get(`${API}/me/shelf`, () =>
            HttpResponse.json({
                data: backlog,
                meta: { page: 1, limit: 1, total: backlog.length },
            })
        ),
        http.get(`${API}/me/game-logs/ids`, () =>
            HttpResponse.json({ data: logged })
        ),
        http.patch(`${API}/me/logs/:id`, record),
        http.post(`${API}/me/logs`, record),
        http.delete(`${API}/me/logs/:id`, ({ request }) => {
            sent.push({ method: "DELETE", url: request.url, body: null });
            return new HttpResponse(null, { status: 204 });
        })
    );
});

const shelves = { played: 12, playing: 3, backlog: 4, wishlist: 0 };
const none = { played: 0, playing: 0, backlog: 0, wishlist: 0 };

const game = (id: number, title: string) => ({
    ...buildGameLog().game!,
    id,
    title,
});

const witcher = buildGameLog({
    status: "playing",
    hoursPlayed: 31,
    achievementsTotal: 50,
    achievementsCompleted: 20,
});
const hades = buildGameLog({
    id: 11,
    status: "playing",
    hoursPlayed: 4,
    rating: null,
    game: game(2, "Hades II"),
});
const balatro = buildGameLog({
    id: 12,
    status: "playing",
    game: game(3, "Balatro"),
});

/** The covers to switch between, in the order the row shows them. */
const covers = () =>
    screen
        .getAllByRole("button")
        .filter((b) => b.hasAttribute("aria-pressed"))
        .map((b) => b.getAttribute("aria-label"));

describe("ReEntryPlate", () => {
    it("welcomes a newcomer rather than back, with nothing on the go", async () => {
        renderWithProviders(<ReEntryPlate {...base} isNew shelves={none} />);

        expect(
            screen.getByRole("heading", { name: "Welcome, Kai" })
        ).toBeInTheDocument();
        expect(
            await screen.findByRole("heading", {
                name: "Start something new",
            })
        ).toBeInTheDocument();
        // Why it isn't the picker.
        expect(
            screen.getByText("Your Playing shelf and backlog are both empty")
        ).toBeInTheDocument();
    });

    it("puts the picker over the backlog's art, with nothing on the go", async () => {
        backlog = [
            buildShelfEntry([
                {
                    ...backlogTop,
                    game: {
                        ...backlogTop.game!,
                        artworkUrl: "https://x.test/b.jpg",
                    },
                },
            ]),
        ];
        const { container } = renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                shelves={{ ...shelves, playing: 0 }}
            />
        );
        expect(
            await screen.findByRole("button", { name: "Pick my next game" })
        ).toBeInTheDocument();
        expect(
            screen.getByText("You’re not playing anything")
        ).toBeInTheDocument();
        expect(screen.getByText("4 games waiting in your backlog")).toBeInTheDocument();
        // The backlog's games are art behind it, not covers to start.
        expect(
            screen.queryByRole("button", { name: /^Start playing/ })
        ).toBeNull();
        expect(container.querySelector("img")).not.toBeNull();
    });

    it("with an empty backlog, sends them to the library over this week's trending art", async () => {
        const { container } = renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                shelves={{ ...shelves, backlog: 0 }}
                trending={[buildGame({ artworkUrl: "https://x.test/a.jpg" })]}
            />
        );
        expect(
            await screen.findByText("Start something new")
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Browse the library" })
        ).toHaveAttribute("href", "/library");
        expect(container.querySelector("img")).not.toBeNull();
    });

    it("sends someone with every trending game logged to the library alone", async () => {
        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                shelves={{ ...shelves, backlog: 0 }}
            />
        );
        expect(
            await screen.findByRole("link", { name: "Browse the library" })
        ).toHaveClass("bg-action");
        expect(screen.queryByRole("link", { name: /backlog/ })).toBeNull();
    });

    it("leads with the game on the go, its figures, and a way to update it", async () => {
        const onUpdateLog = vi.fn();
        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={[witcher, hades]}
                shelves={shelves}
                onUpdateLog={onUpdateLog}
            />
        );

        expect(
            screen.getByRole("heading", { name: "Now playing" })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "The Witcher 3: Wild Hunt" })
        ).toHaveAttribute("href", "/game/1");
        expect(screen.getByText("31h")).toBeInTheDocument();
        expect(screen.getByText("40%")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Update" }));
        expect(onUpdateLog).toHaveBeenCalledWith(witcher);
    });

    it("says so when a run has nothing to show yet", () => {
        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={[{ ...hades, hoursPlayed: null }]}
                shelves={shelves}
            />
        );
        expect(screen.getByText("No hours or rating yet")).toBeInTheDocument();
    });

    // The row never reorders: picking another only moves which is shown.
    it("shows another game on the go from its cover, the row staying put", async () => {
        const onUpdateLog = vi.fn();
        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={[witcher, hades, balatro]}
                shelves={shelves}
                onUpdateLog={onUpdateLog}
            />
        );
        const order = ["The Witcher 3: Wild Hunt", "Hades II", "Balatro"];

        expect(covers()).toEqual(order);
        expect(
            screen.getByRole("button", { name: "The Witcher 3: Wild Hunt" })
        ).toHaveAttribute("aria-pressed", "true");

        await userEvent.click(screen.getByRole("button", { name: "Hades II" }));
        expect(
            screen.getByRole("link", { name: "Hades II" })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Hades II" })
        ).toHaveAttribute("aria-pressed", "true");
        expect(covers()).toEqual(order);

        await userEvent.click(screen.getByRole("button", { name: "Update" }));
        expect(onUpdateLog).toHaveBeenCalledWith(hades);
    });

    it("keeps the row of covers for when there's more than one", () => {
        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={[witcher]}
                shelves={{ ...shelves, playing: 1 }}
            />
        );
        expect(screen.queryByText(/^\d+ games?$/)).toBeNull();
    });

    it("counts what doesn't fit, and opens the shelf from the count", () => {
        const many = [witcher, hades, balatro].concat(
            [13, 14, 15].map((id) =>
                buildGameLog({
                    id,
                    status: "playing",
                    game: game(id, `G${id}`),
                })
            )
        );
        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={many}
                shelves={{ ...shelves, playing: 8 }}
            />
        );
        // Four covers and the count, in the space of five.
        expect(covers()).toHaveLength(4);
        const rest = screen.getByRole("link", { name: "See all 8" });
        expect(rest).toHaveTextContent("+4");
        expect(rest).toHaveAttribute(
            "href",
            "/user/devuser/games?type=playing"
        );
    });

    it("opens each shelf from its count", () => {
        renderWithProviders(
            <ReEntryPlate {...base} isNew={false} shelves={shelves} />
        );
        expect(
            screen.getByRole("link", { name: /Played\s*12/ })
        ).toHaveAttribute("href", "/user/devuser/games?type=played");
    });

    it("opens your lists from their count, beside the shelves", async () => {
        server.use(
            http.get(`${API}/me/lists`, () =>
                HttpResponse.json([
                    { id: 1, name: "Replays", colour: null, gameCount: 3 },
                    { id: 2, name: "Someday", colour: null, gameCount: 0 },
                ])
            )
        );
        renderWithProviders(
            <ReEntryPlate {...base} isNew={false} shelves={shelves} />
        );
        expect(
            await screen.findByRole("link", { name: /Lists\s*2/ })
        ).toHaveAttribute("href", "/user/devuser/lists");
    });

    it("makes picking the next game the backlog card's call to action", async () => {
        renderWithProviders(
            <ReEntryPlate {...base} isNew={false} shelves={shelves} />
        );
        expect(
            await screen.findByRole("button", { name: "Pick my next game" })
        ).toBeInTheDocument();
    });

    it("keeps a quiet way to pick another game beside what's being played, while there's a backlog", () => {
        const { unmount } = renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={[witcher]}
                shelves={shelves}
            />
        );
        // At the top, on the "Now playing" line.
        expect(
            screen.getByRole("button", { name: "Pick another game" })
                .parentElement
        ).toHaveTextContent(/Now playing/);
        unmount();

        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={[witcher]}
                shelves={{ ...shelves, backlog: 0 }}
            />
        );
        expect(
            screen.queryByRole("button", { name: "Pick another game" })
        ).not.toBeInTheDocument();
    });

    it("puts it on the line of what's on the go, with more than one", () => {
        renderWithProviders(
            <ReEntryPlate
                {...base}
                isNew={false}
                playing={[witcher, hades]}
                shelves={shelves}
            />
        );
        const pick = screen.getByRole("button", { name: "Pick another game" });
        expect(pick.parentElement).toHaveTextContent("3 games");
        expect(
            screen.getAllByRole("button", { name: "Pick another game" })
        ).toHaveLength(1);
    });

    describe("while loading", () => {
        it("greets no one until it knows whether they're new", () => {
            renderWithProviders(
                <ReEntryPlate {...base} isNew={undefined} shelves={shelves} />
            );
            // Empty, as toHaveTextContent("") would pass whatever it said.
            expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
                ""
            );
        });

        it("holds the card's place rather than saying nothing's on the go", () => {
            renderWithProviders(
                <ReEntryPlate
                    {...base}
                    isNew={false}
                    playing={undefined}
                    shelves={shelves}
                />
            );
            expect(
                screen.queryByText(/Start something new|not playing anything/)
            ).toBeNull();
            expect(screen.queryByText("Now playing")).toBeNull();
        });

        // What it offers depends on the backlog, so it doesn't guess.
        it("waits for the shelves before asking for something to start", () => {
            renderWithProviders(
                <ReEntryPlate {...base} isNew={false} shelves={undefined} />
            );
            expect(
                screen.queryByText(/Start something new|not playing anything/)
            ).toBeNull();
        });

        it("shows no shelf counts before they arrive, rather than zeros", () => {
            renderWithProviders(
                <ReEntryPlate {...base} isNew={false} shelves={undefined} />
            );
            const played = screen.getByRole("link", { name: "Played" });
            expect(played).toHaveAttribute(
                "href",
                "/user/devuser/games?type=played"
            );
            expect(played).not.toHaveTextContent("0");
        });

        it("draws the outline with nothing to follow before the account loads", () => {
            renderWithProviders(<ReEntrySkeleton />);
            expect(screen.queryAllByRole("link")).toHaveLength(0);
            expect(screen.getByText("Played")).toBeInTheDocument();
        });
    });
});
