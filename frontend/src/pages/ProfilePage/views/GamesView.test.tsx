import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { http, HttpResponse } from "msw";
import type { UserStats } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import {
    buildGame,
    buildGameLog,
    buildShelfEntry,
} from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import GamesView from "./GamesView";

// The viewer's own logged games, as "in common" weighs a shelf against.
let mine: Set<number> | undefined;

// Signed in, as the picker's banner asks for your own backlog.
vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: { username: "devuser" } }),
}));

vi.mock("../lib/useShelfTileActions", () => ({
    useShelfTileActions: () => ({
        buildTileActions: () => [],
        myLogGameIds: mine,
    }),
}));

const API = "http://localhost:3000/api/v1";

let shelfAsked: URLSearchParams | null;

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
    shelfAsked = null;
    mine = undefined;
    server.use(
        http.get(`${API}/users/:username/shelf/genres`, () =>
            HttpResponse.json(["adventure", "role-playing-rpg"])
        ),
        http.get(`${API}/genres`, () =>
            HttpResponse.json({
                data: [
                    { slug: "adventure", name: "Adventure" },
                    { slug: "puzzle", name: "Puzzle" },
                    { slug: "role-playing-rpg", name: "Role-playing (RPG)" },
                ],
            })
        ),
        http.get(`${API}/users/:username/shelf`, ({ request }) => {
            shelfAsked = new URL(request.url).searchParams;
            return HttpResponse.json({
                data: [],
                meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
            });
        }),
        http.get(`${API}/users/:username/shelf/consoles`, () =>
            HttpResponse.json(["playstation5", "steam"])
        ),
        http.get(`${API}/platforms/systems`, () =>
            HttpResponse.json({
                data: [
                    {
                        slug: "steam",
                        displayName: "Steam",
                        platformSlug: "steam",
                        sortOrder: 10,
                    },
                    {
                        slug: "playstation5",
                        displayName: "PlayStation 5",
                        platformSlug: "playstation",
                        sortOrder: 20,
                    },
                ],
            })
        )
    );
});

const Search = () => <output>{useLocation().search}</output>;

const setup = (
    route: string,
    isMyAccount = true,
    byStatus?: Record<string, number>
) => {
    renderWithProviders(
        <>
            <GamesView
                username="devuser"
                isMyAccount={isMyAccount}
                stats={byStatus && ({ byStatus } as unknown as UserStats)}
                canSee
            />
            <Search />
        </>,
        { route }
    );
    return userEvent.setup({ delay: null });
};

const search = () =>
    new URLSearchParams(screen.getByRole("status").textContent!);

describe("the picker by a link", () => {
    beforeEach(() =>
        server.use(
            http.get(`${API}/me/pick-pool`, () =>
                HttpResponse.json({ data: [] })
            ),
            http.get(`${API}/me/lists`, () => HttpResponse.json({ data: [] }))
        )
    );

    it("opens on your own backlog, and leaves the URL as it closes", async () => {
        const user = setup("/user/devuser/games?type=backlog&edit=pick");
        await screen.findByRole("dialog", {
            name: "Let us pick your next game",
        });
        await user.click(screen.getByRole("button", { name: "Close" }));
        await waitFor(() => expect(search().get("edit")).toBeNull());
        expect(search().get("type")).toBe("backlog");
    });

    it("doesn't on somebody else's", async () => {
        setup("/user/devuser/games?type=backlog&edit=pick", false);
        await waitFor(() => expect(shelfAsked).not.toBeNull());
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});

describe("GamesView's filters", () => {
    it("puts the platform in the URL and starts the shelf again", async () => {
        const user = setup("/user/devuser/games?type=played&page=2");

        await user.click(
            await screen.findByRole("button", { name: /Filters/ })
        );
        // The menu is portalled out of the popover; picking in it must not
        // close the popover before the pick lands.
        await user.click(screen.getByRole("button", { name: "Platform" }));
        await user.click(
            await screen.findByRole("option", { name: /PlayStation 5/ })
        );

        expect(search().get("platform")).toBe("playstation5");
        expect(search().get("page")).toBeNull();
        await waitFor(() =>
            expect(shelfAsked?.get("system")).toBe("playstation5")
        );
    });

    it("takes the sort in too, where the profile's header stacks", async () => {
        vi.stubGlobal("innerWidth", 1023);
        const user = setup("/user/devuser/games?type=played");

        await user.click(
            await screen.findByRole("button", { name: "Sort and filter" })
        );

        const popover = screen.getByRole("dialog", {
            name: "Sort and filter",
        });
        expect(within(popover).getByText("Sort by")).toBeInTheDocument();
    });

    it("lets go of the platform on another shelf, which has its own", async () => {
        const user = setup("/user/devuser/games?type=played&platform=steam");

        await user.click(await screen.findByRole("tab", { name: /Backlog/ }));

        expect(search().get("type")).toBe("backlog");
        expect(search().get("platform")).toBeNull();
    });

    it("clears the ending and the platform together", async () => {
        const user = setup(
            "/user/devuser/games?type=played&ending=finished&platform=steam"
        );

        await user.click(
            await screen.findByRole("button", { name: "Filters, 2 on" })
        );
        await user.click(screen.getByRole("button", { name: "Clear" }));

        expect(search().get("ending")).toBeNull();
        expect(search().get("platform")).toBeNull();
        expect(search().get("type")).toBe("played");
    });

    it("searches the shelf by title, from the first page", async () => {
        const user = setup("/user/devuser/games?type=played&page=2");

        await user.click(
            await screen.findByRole("button", { name: "Filters" })
        );
        await user.type(
            screen.getByRole("searchbox", { name: "Search titles" }),
            "zelda"
        );

        await waitFor(() => expect(search().get("q")).toBe("zelda"));
        expect(search().get("page")).toBeNull();
        await waitFor(() => expect(shelfAsked?.get("q")).toBe("zelda"));
        expect(
            await screen.findByText(
                "Nothing on this shelf has “zelda” in its title."
            )
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Filters, 1 on" })
        ).toBeInTheDocument();
    });

    it("keeps the search on another shelf", async () => {
        const user = setup("/user/devuser/games?type=played&q=zelda");

        await user.click(await screen.findByRole("tab", { name: /Backlog/ }));

        expect(search().get("q")).toBe("zelda");
        await user.click(screen.getByRole("button", { name: "Filters, 1 on" }));
        expect(
            screen.getByRole("searchbox", { name: "Search titles" })
        ).toHaveValue("zelda");
    });

    it("clears the search with the other filters", async () => {
        const user = setup(
            "/user/devuser/games?type=played&q=zelda&platform=steam"
        );

        await user.click(
            await screen.findByRole("button", { name: "Filters, 2 on" })
        );
        await user.click(screen.getByRole("button", { name: "Clear" }));

        expect(search().get("q")).toBeNull();
        expect(search().get("platform")).toBeNull();
        expect(
            screen.getByRole("searchbox", { name: "Search titles" })
        ).toHaveValue("");
    });

    it("filters by a genre on the shelf, and lets go of it on another", async () => {
        const user = setup("/user/devuser/games?type=played&page=2");

        await user.click(
            await screen.findByRole("button", { name: "Filters" })
        );
        await user.click(await screen.findByRole("button", { name: "Genre" }));
        // Only the genres on this shelf are offered.
        expect(screen.queryByRole("option", { name: "Puzzle" })).toBeNull();
        await user.click(
            await screen.findByRole("option", { name: "Role-playing (RPG)" })
        );

        expect(search().get("genre")).toBe("role-playing-rpg");
        expect(search().get("page")).toBeNull();
        await waitFor(() =>
            expect(shelfAsked?.get("genre")).toBe("role-playing-rpg")
        );

        await user.click(screen.getByRole("tab", { name: /Backlog/ }));
        expect(search().get("genre")).toBeNull();
    });

    it("offers only what's in common on someone else's shelf, counted", async () => {
        mine = new Set([1]);
        const asked: URLSearchParams[] = [];
        server.use(
            http.get(`${API}/users/:username/shelf`, ({ request }) => {
                const params = new URL(request.url).searchParams;
                asked.push(params);
                return HttpResponse.json({
                    data: [],
                    meta: { page: 1, limit: 20, total: 7, totalPages: 1 },
                });
            })
        );
        const user = setup(
            "/user/devuser/games?type=played&genre=adventure",
            false
        );

        await user.click(
            await screen.findByRole("button", { name: /^Filters/ })
        );
        const toggle = await screen.findByRole("switch", {
            name: /^Only show games you have both logged\s*,\s*7 games$/,
        });
        // The count is asked with the other filters on, for one row.
        expect(
            asked.some(
                (p) =>
                    p.get("common") === "both" &&
                    p.get("limit") === "1" &&
                    p.get("genre") === "adventure"
            )
        ).toBe(true);

        await user.click(toggle);
        expect(search().get("common")).toBe("both");
        expect(toggle).toHaveAttribute("aria-checked", "true");
        await waitFor(() =>
            expect(
                asked.some(
                    (p) => p.get("common") === "both" && p.get("limit") !== "1"
                )
            ).toBe(true)
        );
    });

    it("doesn't offer it on your own shelf, or ask for it", async () => {
        mine = new Set([1]);
        const user = setup("/user/devuser/games?type=played&common=both");

        await user.click(
            await screen.findByRole("button", { name: "Filters" })
        );
        expect(screen.queryByRole("button", { name: "In common" })).toBeNull();
        await waitFor(() => expect(shelfAsked).not.toBeNull());
        expect(shelfAsked?.get("common")).toBeNull();
    });

    it("closes on a press outside, but not on a pick inside", async () => {
        const user = setup("/user/devuser/games?type=played");

        await user.click(
            await screen.findByRole("button", { name: /Filters/ })
        );
        await user.click(screen.getByRole("button", { name: "How it ended" }));
        await user.click(
            await screen.findByRole("option", { name: /Finished/ })
        );
        expect(screen.getByRole("dialog")).toBeInTheDocument();

        await user.click(document.body);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});

describe("importing games", () => {
    it("is offered on an empty played shelf", async () => {
        setup("/user/devuser/games?type=played");
        expect(
            await screen.findByRole("button", { name: "Import games" })
        ).toBeInTheDocument();
    });

    it("is offered on an empty wishlist, which a spreadsheet can fill", async () => {
        server.use(
            http.get(`${API}/users/:username/wishlist`, () =>
                HttpResponse.json({ data: [], consoles: [] })
            )
        );
        setup("/user/devuser/games?type=wishlist");
        expect(
            await screen.findByRole("button", { name: "Import games" })
        ).toBeInTheDocument();
    });
});

describe("an empty wishlist", () => {
    beforeEach(() =>
        server.use(
            http.get(`${API}/users/:username/wishlist`, () =>
                HttpResponse.json({ data: [], consoles: [] })
            )
        )
    );

    // It used to offer six guessed from their genres.
    it("guesses at nothing, and sends its owner to the library", async () => {
        setup("/user/devuser/games?type=wishlist");
        expect(
            await screen.findByRole("link", { name: "Browse the library" })
        ).toHaveAttribute("href", "/library");
        expect(
            screen.queryByRole("button", { name: /^Add / })
        ).not.toBeInTheDocument();
    });

    it("only says so on someone else's", async () => {
        setup("/user/marlowe/games?type=wishlist", false);
        expect(
            await screen.findByText("Nothing on their wishlist")
        ).toBeVisible();
        expect(
            screen.queryByRole("link", { name: "Browse the library" })
        ).not.toBeInTheDocument();
    });
});

describe("picking what to play next", () => {
    const backlogOfOne = () =>
        server.use(
            http.get(`${API}/users/:username/shelf`, ({ request }) => {
                shelfAsked = new URL(request.url).searchParams;
                return HttpResponse.json({
                    data: [buildShelfEntry()],
                    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
                });
            })
        );

    const counts = (playing: number) => ({
        played: 0,
        playing,
        backlog: 1,
        wishlist: 0,
    });

    it("is offered above your backlog with nothing on the go", async () => {
        backlogOfOne();
        setup("/user/devuser/games?type=backlog", true, counts(0));
        expect(
            await screen.findByRole("button", { name: "Pick my next game" })
        ).toBeInTheDocument();
        expect(screen.getByText("Not playing anything")).toBeInTheDocument();
    });

    it("stays out of the way while something's on the go", async () => {
        backlogOfOne();
        setup("/user/devuser/games?type=backlog", true, counts(2));
        await waitFor(() => expect(shelfAsked?.get("status")).toBe("backlog"));
        expect(
            screen.queryByRole("button", { name: "Pick my next game" })
        ).not.toBeInTheDocument();
    });

    it("offers an empty Playing shelf its own backlog to start, or one picked", async () => {
        const waiting = buildGameLog({ id: 31, gameId: 5, status: "backlog" });
        const patched: unknown[] = [];
        server.use(
            http.get(`${API}/me/shelf`, () =>
                HttpResponse.json({
                    data: [
                        buildShelfEntry([
                            {
                                ...waiting,
                                game: buildGame({ id: 5, title: "Hades" }),
                            },
                        ]),
                    ],
                    meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
                })
            ),
            http.get(`${API}/me/game-logs/ids`, () =>
                HttpResponse.json({
                    data: [
                        {
                            gameId: 5,
                            status: "backlog",
                            playedStatus: null,
                            rating: null,
                            logs: [waiting],
                        },
                    ],
                })
            ),
            http.patch(`${API}/me/logs/:id`, async ({ request, params }) => {
                patched.push([params.id, await request.json()]);
                return HttpResponse.json({ ...waiting, status: "playing" });
            })
        );
        setup("/user/devuser/games?type=playing", true, counts(0));
        expect(
            await screen.findByRole("button", { name: "Pick one for me" })
        ).toBeInTheDocument();
        await userEvent.click(
            await screen.findByRole("button", { name: "Start playing Hades" })
        );
        await waitFor(() =>
            expect(patched).toEqual([
                [
                    "31",
                    expect.objectContaining({
                        status: "playing",
                        startDate: expect.any(String),
                    }),
                ],
            ])
        );
    });

    it("sends an empty Playing shelf to the library, with no backlog", async () => {
        setup("/user/devuser/games?type=playing", true, {
            ...counts(0),
            backlog: 0,
        });
        expect(
            await screen.findByRole("link", { name: "Browse the library" })
        ).toHaveAttribute("href", "/library");
        expect(
            screen.queryByRole("button", { name: "Pick my next game" })
        ).not.toBeInTheDocument();
    });

    it("isn't offered on someone else's backlog", async () => {
        backlogOfOne();
        setup("/user/devuser/games?type=backlog", false, counts(0));
        await waitFor(() => expect(shelfAsked?.get("status")).toBe("backlog"));
        expect(
            screen.queryByRole("button", { name: "Pick my next game" })
        ).not.toBeInTheDocument();
    });
});

describe("the shelf tabs", () => {
    it("say what each shelf is on hover, not under them", async () => {
        setup("/user/devuser/games?type=backlog");
        expect(
            await screen.findByRole("tab", { name: /Backlog/ })
        ).toHaveAttribute("title", "Games waiting to be started");
        expect(
            screen.queryByText("Games waiting to be started.")
        ).not.toBeInTheDocument();
    });
});

describe("GamesView when a shelf doesn't load", () => {
    it.each([
        ["/me/games?type=played", "shelf"],
        ["/me/games?type=wishlist", "wishlist"],
    ])(
        "says so at %s, with no counts and no empty shelf",
        async (route, path) => {
            server.use(
                http.get(
                    `${API}/users/:username/${path}`,
                    () => new HttpResponse(null, { status: 500 })
                )
            );
            setup(route);
            expect(
                await screen.findByText("These games didn’t load")
            ).toBeInTheDocument();
            expect(
                screen.queryByText(/wishlist is empty|No played games/)
            ).toBeNull();
            expect(screen.queryByText("0")).toBeNull();
        }
    );
});
