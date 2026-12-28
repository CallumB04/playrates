import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { http, HttpResponse } from "msw";
import type { UserStats } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { buildGame, buildShelfEntry } from "../../../test/msw/handlers";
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
            screen.getByRole("searchbox", { name: "Title" }),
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
        expect(screen.getByRole("searchbox", { name: "Title" })).toHaveValue(
            "zelda"
        );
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
        expect(screen.getByRole("searchbox", { name: "Title" })).toHaveValue(
            ""
        );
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
    const offer = (asked: URLSearchParams[] = []) =>
        server.use(
            http.get(`${API}/users/:username/wishlist`, () =>
                HttpResponse.json({ data: [], consoles: [] })
            ),
            http.get(`${API}/me/onboarding`, () =>
                HttpResponse.json({
                    aim: "new",
                    step: "finish",
                    genres: ["puzzle", "cosy"],
                })
            ),
            http.get(`${API}/me/game-logs/ids`, () =>
                HttpResponse.json({
                    data: [
                        {
                            gameId: 2,
                            status: "played",
                            playedStatus: null,
                            rating: null,
                            logs: [],
                        },
                    ],
                })
            ),
            http.get(`${API}/onboarding/games`, ({ request }) => {
                asked.push(new URL(request.url).searchParams);
                return HttpResponse.json({
                    data: Array.from({ length: 9 }, (_, i) => ({
                        ...buildGame({ id: i + 1, title: `Game ${i + 1}` }),
                        kind: i === 8 ? "upcoming" : "popular",
                    })),
                    more: false,
                });
            })
        );

    it("offers six games in their genres, one not out yet among them, none they already have", async () => {
        const asked: URLSearchParams[] = [];
        offer(asked);
        setup("/user/devuser/games?type=wishlist");
        const covers = await screen.findAllByRole("button", {
            name: /^Add Game \d to your wishlist$/,
        });
        expect(covers.map((c) => c.getAttribute("aria-label"))).toEqual(
            [1, 3, 4, 5, 6, 9].map((n) => `Add Game ${n} to your wishlist`)
        );
        expect(asked[0]!.get("genres")).toBe("cosy,puzzle");
    });

    it("adds one with a tap, and leaves the rest where they were", async () => {
        offer();
        const added: unknown[] = [];
        server.use(
            http.post(`${API}/me/logs`, async ({ request }) => {
                added.push(await request.json());
                return HttpResponse.json({ id: 1 }, { status: 201 });
            })
        );
        setup("/user/devuser/games?type=wishlist");
        const first = await screen.findByRole("button", {
            name: "Add Game 1 to your wishlist",
        });
        await userEvent.click(first);
        await waitFor(() =>
            expect(added).toEqual([{ gameId: 1, status: "wishlist" }])
        );
        expect(first).toHaveAttribute("aria-pressed", "true");
        expect(
            screen.getByRole("button", { name: "Add Game 3 to your wishlist" })
        ).toBeInTheDocument();
    });

    it("suggests nothing on someone else's", async () => {
        offer();
        setup("/user/marlowe/games?type=wishlist", false);
        expect(await screen.findByText("Nothing here yet.")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /^Add Game/ })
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

    it("is the empty Playing shelf's call to action, with a backlog", async () => {
        setup("/user/devuser/games?type=playing", true, counts(0));
        expect(
            await screen.findByRole("button", { name: "Pick my next game" })
        ).toBeInTheDocument();
        // The other way in is the backlog it picks from.
        await userEvent.click(
            screen.getByRole("button", { name: "View backlog" })
        );
        await waitFor(() => expect(shelfAsked?.get("status")).toBe("backlog"));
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
