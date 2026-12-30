import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router-dom";
import type { MyProfile, Onboarding, ShelfEntry } from "@playrates/shared";
import { server } from "../../test/msw/server";
import {
    buildGame,
    buildGameLog,
    buildProfile,
    buildProgress,
    buildShelfEntry,
    paginated,
} from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import { resetRetries } from "../../lib/retryUntilSaved";
import { rememberJoinedFrom } from "../../lib/joinedFrom";
import WelcomeGate from "../../components/onboarding/WelcomeGate";
import WelcomePage from "./WelcomePage";
import { resetUnsaved } from "./lib/savedJourney";

const API = "http://localhost:3000/api/v1";

const auth = vi.hoisted(() => ({
    user: null as unknown,
    session: null as unknown,
    isLoading: false,
    signOut: vi.fn(),
}));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ mode: null, open: vi.fn(), close: vi.fn() }),
}));

const GAMES = ["Hades", "Celeste", "Portal", "Tetris"].map((title, i) =>
    buildGame({ id: i + 1, title, slug: title.toLowerCase() })
);
const PICTURE = {
    gameId: 1,
    title: "Hades",
    url: "https://images.igdb.com/igdb/image/upload/t_1080p/h1.jpg",
    thumbUrl: "https://images.igdb.com/igdb/image/upload/t_1080p/h1.jpg",
};

/** What the account has, as the API would keep it. */
let saved: Onboarding;
let logs: { id: number; gameId: number; status: string; rating?: number }[];
let writes: string[];
let events: object[];

const entry = (log: (typeof logs)[number]): ShelfEntry => {
    const game = GAMES.find((g) => g.id === log.gameId)!;
    const full = buildGameLog({
        id: log.id,
        gameId: log.gameId,
        status: log.status as never,
        rating: log.rating ?? null,
        createdAt: new Date().toISOString(),
    });
    const plain = { ...full, game: undefined };
    const built = buildShelfEntry();
    return {
        ...built,
        game,
        logs: [plain],
        rollup: { ...built.rollup, rating: log.rating ?? null },
    };
};

beforeEach(() => {
    localStorage.clear();
    resetRetries();
    resetUnsaved();
    // The arrival is for the first time here; it isn't what's looked at.
    localStorage.setItem("pr_welcome_arrived", "1");
    auth.isLoading = false;
    auth.signOut = vi.fn();
    auth.user = buildProfile({ username: "newplayer", onboardedAt: null });
    saved = { aim: null, step: "question", genres: [] };
    logs = [];
    writes = [];
    events = [];
    const write = (name: string) => writes.push(name);
    server.use(
        http.get(`${API}/me/onboarding`, () => HttpResponse.json(saved)),
        http.patch(`${API}/me/onboarding`, async ({ request }) => {
            const { aim, step, genres } = {
                ...saved,
                ...((await request.json()) as Partial<Onboarding>),
            };
            saved = { aim, step, genres };
            return HttpResponse.json(saved);
        }),
        http.get(`${API}/onboarding/games`, ({ request }) => {
            const page = new URL(request.url).searchParams.get("page");
            return HttpResponse.json({
                data: (page === "2" ? GAMES.slice(3) : GAMES.slice(0, 3)).map(
                    (game) => ({ ...game, kind: "popular" })
                ),
                more: page !== "2",
            });
        }),
        http.get(`${API}/me/onboarding/backgrounds`, () =>
            HttpResponse.json({ data: [PICTURE] })
        ),
        http.put(`${API}/me/onboarding/background`, async ({ request }) => {
            write(`background ${JSON.stringify(await request.json())}`);
            return HttpResponse.json(auth.user as MyProfile);
        }),
        http.post(`${API}/me/welcome/events`, async ({ request }) => {
            events.push((await request.json()) as object);
            return new HttpResponse(null, { status: 204 });
        }),
        http.get(`${API}/me/shelf`, ({ request }) => {
            const status = new URL(request.url).searchParams.get("status");
            return HttpResponse.json(
                paginated(logs.filter((l) => l.status === status).map(entry))
            );
        }),
        http.get(`${API}/me/game-logs/ids`, () =>
            HttpResponse.json({ data: [] })
        ),
        http.post(`${API}/me/logs`, async ({ request }) => {
            const { gameId, status } = (await request.json()) as {
                gameId: number;
                status: string;
            };
            write(`add ${gameId} ${status}`);
            logs.push({ id: gameId * 10, gameId, status });
            return HttpResponse.json(
                buildGameLog({ id: gameId * 10, gameId } as never)
            );
        }),
        http.patch(`${API}/me/logs/:id`, async ({ request, params }) => {
            const change = (await request.json()) as object;
            write(`log ${params.id} ${JSON.stringify(change)}`);
            logs = logs.map((l) =>
                l.id === Number(params.id) ? { ...l, ...change } : l
            );
            return HttpResponse.json(buildGameLog());
        }),
        http.delete(`${API}/me/logs/:id`, ({ params }) => {
            write(`remove ${params.id}`);
            logs = logs.filter((l) => l.id !== Number(params.id));
            return new HttpResponse(null, { status: 204 });
        }),
        http.patch(`${API}/profiles/me`, async ({ request }) => {
            write(`profile ${JSON.stringify(await request.json())}`);
            return HttpResponse.json(auth.user as MyProfile);
        }),
        http.post(`${API}/profiles/me/onboarded`, () => {
            write("onboarded");
            return HttpResponse.json(auth.user as MyProfile);
        }),
        http.post(`${API}/me/progress`, () =>
            HttpResponse.json(buildProgress({ xp: 60 }))
        ),
        http.post(`${API}/me/progress/seen`, () =>
            HttpResponse.json(buildProgress({ xp: 60 }))
        )
    );
});

const Where = () => {
    const { pathname } = useLocation();
    return <p data-testid="where">{pathname}</p>;
};
const land = (route = "/welcome") => {
    const user = userEvent.setup();
    const view = renderWithProviders(
        <>
            <WelcomeGate />
            <Where />
            <Routes>
                <Route path="/welcome" element={<WelcomePage />} />
                <Route path="*" element={<p>Elsewhere</p>} />
            </Routes>
        </>,
        { route }
    );
    return { user, ...view };
};
const where = () => screen.getByTestId("where").textContent;
const heading = (name: string | RegExp) =>
    screen.findByRole("heading", { level: 1, name });
/** The button is drawn for each size, only one of them shown. */
const press = async (
    user: ReturnType<typeof userEvent.setup>,
    name: string | RegExp
) => {
    const [button] = await screen.findAllByRole("button", { name });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
};

const theEnd = async (user: ReturnType<typeof userEvent.setup>) => {
    await screen.findAllByRole("heading", { name: "Make it yours" });
    await screen.findAllByRole("button", { name: "Hades, picture 1" });
    await press(user, "Continue");
    await heading("Who can see your profile?");
    for (const button of screen.getAllByRole("button", { name: "Finish" }))
        expect(button).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: /Friends/ }));
    await user.type(screen.getByLabelText("First name (optional)"), "Sam");
    await press(user, "Finish");
    await heading(/^Welcome to PlayRates,/);
};

describe("the welcome", () => {
    it("takes someone who's played some games through rating them to the end", async () => {
        const { user } = land();
        await heading("What brings you here?");
        await press(user, "Log games I’ve played");
        await heading("What have you played?");
        await press(user, "Hades");
        await press(user, "Celeste");
        await press(user, "Add 2 games");

        await heading(/Hades|Celeste/);
        const meter = await screen.findByRole("slider");
        meter.focus();
        await user.keyboard("{End}");
        await press(user, "Next game");
        await press(user, "Skip");
        await theEnd(user);

        await waitFor(() => expect(writes).toContain("onboarded"));
        // Still there once what was typed has been saved and let go of.
        await heading(/^Welcome to PlayRates,.* Sam$/);
        expect(writes).toContain("add 1 played");
        expect(writes).toContain("add 2 played");
        expect(writes.some((w) => /^log \d+ {"rating":10}$/.test(w))).toBe(
            true
        );
        expect(writes).toContain(
            `background ${JSON.stringify({ gameId: 1, url: PICTURE.url })}`
        );
        // A real name starts hidden, whoever can see the rest.
        expect(writes).toContain(
            `profile ${JSON.stringify({
                profileVisibility: "friends",
                firstName: "Sam",
                aboutVisibility: { firstName: "private" },
            })}`
        );
        expect(saved).toMatchObject({ aim: "played", step: "finish" });
        await waitFor(() =>
            expect(events).toContainEqual({
                step: "played_rate",
                action: "skip",
            })
        );

        await user.click(
            screen.getByRole("link", { name: "Go to my profile" })
        );
        expect(where()).toBe("/user/newplayer");
    }, 20_000);

    it("asks what someone new likes before suggesting anything", async () => {
        const { user } = land();
        await press(user, "Find something new");
        await heading("What do you like playing?");
        for (const button of screen.getAllByRole("button", {
            name: "Continue",
        }))
            expect(button).toBeDisabled();
        for (const genre of ["Cosy", "Puzzle", "RPG", "Horror"])
            await press(user, genre);
        // A fifth has to wait for one of them to come off.
        const fifth = screen.getByRole("button", { name: "Racing" });
        expect(fifth).toHaveAttribute("aria-disabled", "true");
        await user.click(fifth);
        expect(fifth).toHaveAttribute("aria-pressed", "false");
        await press(user, "Horror");
        expect(fifth).not.toHaveAttribute("aria-disabled");
        await press(user, "Continue");
        await heading("Which ones look good?");
        await press(user, "Portal");
        await press(user, "Show me others");
        await screen.findByRole("button", { name: "Tetris" });
        await press(user, "Add 1 to my wishlist");
        await screen.findAllByRole("heading", { name: "Make it yours" });
        expect(writes).toEqual(["add 3 wishlist"]);
        expect(saved.genres).toEqual(["cosy", "puzzle", "rpg"]);
    }, 15_000);

    it("has three answers to the question and no way past it", async () => {
        land();
        await heading("What brings you here?");
        const names = screen
            .getAllByRole("button")
            .map((button) => button.textContent);
        expect([...new Set(names)]).toEqual([
            "Log out",
            "Log games I’ve played",
            "Sort out my backlog",
            "Find something new",
        ]);
    });

    it("moves on from the question even when the answer can't be saved", async () => {
        server.use(
            http.patch(`${API}/me/onboarding`, () => HttpResponse.error())
        );
        // Somebody else's, as what's unsaved is kept for the next visit.
        auth.user = buildProfile({ id: "offline", onboardedAt: null });
        const { user } = land();
        await press(user, "Sort out my backlog");
        await heading("What’s waiting to be played?");
    });

    it("lets every step after the question be skipped, adding and changing nothing", async () => {
        const { user } = land();
        await press(user, "Find something new");
        for (const title of [
            "What do you like playing?",
            "Which ones look good?",
        ]) {
            await heading(title);
            await press(user, "Skip");
        }
        await screen.findAllByRole("heading", { name: "Make it yours" });
        await press(user, "Skip");
        await heading("Who can see your profile?");
        await press(user, "Skip");
        await heading(/^Welcome to PlayRates,.* newplayer$/);
        await waitFor(() => expect(writes).toEqual(["onboarded"]));
    }, 15_000);

    it("carries on for somebody who was just looking around", async () => {
        saved = { aim: "around", step: "played", genres: [] };
        const { user } = land();
        await heading("What have you played?");
        await press(user, "Back");
        await heading("What brings you here?");
    });

    it("has nobody chosen for them, however old they are", async () => {
        saved = { aim: "new", step: "visibility", genres: [] };
        auth.user = buildProfile({
            onboardedAt: null,
            birthDate: "1990-01-01",
        });
        land();
        await heading("Who can see your profile?");
        for (const radio of screen.getAllByRole("radio")) {
            expect(radio).not.toBeChecked();
        }
    });

    it("goes back to a step as it was left, where a game can come off again", async () => {
        const { user } = land();
        await press(user, "Sort out my backlog");
        await press(user, "Hades");
        await press(user, "Celeste");
        await press(user, "Add 2 games");
        await heading("Let us pick your next game");
        await press(user, "Back");
        await heading("What’s waiting to be played?");
        const hades = await screen.findByRole("button", { name: "Hades" });
        await waitFor(() =>
            expect(hades).toHaveAttribute("aria-pressed", "true")
        );
        await user.click(hades);
        await press(user, "Continue");
        await waitFor(() => expect(writes).toContain("remove 10"));
    }, 15_000);

    it("is picked up where it was left", async () => {
        saved = { aim: "new", step: "visibility", genres: ["cosy"] };
        land();
        await heading("Who can see your profile?");
    });

    it("is where they left it after stepping out to read the terms", async () => {
        const { user, unmount, queryClient } = land();
        await press(user, "Find something new");
        await heading("What do you like playing?");
        unmount();
        expect(queryClient.getQueryData(["onboarding"])).toMatchObject({
            aim: "new",
            step: "genres",
        });
    });

    it("is picked up on this device when the account can't be asked", async () => {
        localStorage.setItem(
            `pr_onboarding:${(auth.user as MyProfile).id}:known`,
            JSON.stringify({ aim: "new", step: "genres" })
        );
        server.use(
            http.get(`${API}/me/onboarding`, () => HttpResponse.error())
        );
        land();
        expect(
            await screen.findByRole(
                "heading",
                { name: "What do you like playing?" },
                { timeout: 8000 }
            )
        ).toBeInTheDocument();
    }, 12_000);

    it("still offers games when the prepared ones can't be had", async () => {
        server.use(
            http.get(`${API}/onboarding/games`, () => HttpResponse.error()),
            http.get(`${API}/games`, () =>
                HttpResponse.json(paginated([GAMES[3]]))
            )
        );
        const { user } = land();
        await press(user, "Log games I’ve played");
        expect(
            await screen.findByRole("button", { name: "Tetris" })
        ).toBeInTheDocument();
    });

    it("keeps a game that didn't save, to try again", async () => {
        server.use(
            http.post(`${API}/me/logs`, () =>
                HttpResponse.json(
                    { error: { code: "internal_error", message: "No" } },
                    { status: 500 }
                )
            )
        );
        const { user } = land();
        await press(user, "Log games I’ve played");
        await press(user, "Hades");
        await press(user, "Add 1 game");
        expect(
            (await screen.findAllByRole("button", { name: "Try again" })).length
        ).toBeGreaterThan(0);
        expect(screen.getByRole("button", { name: "Hades" })).toHaveAttribute(
            "aria-pressed",
            "true"
        );
    });

    it("finds a game that isn't on the wall, and keeps it there once picked", async () => {
        server.use(
            http.get(`${API}/games`, () =>
                HttpResponse.json(paginated([GAMES[3]]))
            )
        );
        const { user } = land();
        await press(user, "Log games I’ve played");
        const box = await screen.findByRole("searchbox", {
            name: "Search for a game",
        });
        fireEvent.change(box, { target: { value: "tetris" } });
        await press(user, "Tetris");
        fireEvent.change(box, { target: { value: "" } });
        await screen.findByRole("button", { name: "Hades" });
        expect(screen.getByRole("button", { name: "Tetris" })).toHaveAttribute(
            "aria-pressed",
            "true"
        );
    });

    it("opens an import as a step of its own, and goes back out of it", async () => {
        const { user } = land();
        await press(user, "Log games I’ve played");
        await press(user, "Spreadsheet");
        await heading(/spreadsheet/i);
        await press(user, "Back");
        await heading("What have you played?");
        await waitFor(() =>
            expect(events).toContainEqual({
                step: "import",
                action: "stop",
                detail: "sheet",
            })
        );
        expect(saved.step).toBe("played");
    }, 10_000);

    it("steps back through an import a stage at a time", async () => {
        const { user } = land();
        await press(user, "Log games I’ve played");
        await press(user, "Spreadsheet");
        await user.upload(
            await screen.findByLabelText("Choose a file"),
            new File(["Title,Status\nHades,Finished\n"], "games.csv", {
                type: "text/csv",
            })
        );
        await screen.findByText("Which column is which?");
        await press(user, "Next");
        await screen.findByText("Where does each status go?");
        await user.click(screen.getAllByRole("button", { name: "Back" })[0]!);
        await screen.findByText("Which column is which?");
        await user.click(screen.getAllByRole("button", { name: "Back" })[0]!);
        await screen.findByLabelText("Choose a file");
    }, 10_000);

    it("logs out from the quiet button", async () => {
        const { user } = land();
        await press(user, "Log out");
        expect(auth.signOut).toHaveBeenCalled();
    });
});

describe("who the welcome is for", () => {
    it("takes someone who owes it there from any page, and back at the end", async () => {
        saved = { aim: "new", step: "finish", genres: [] };
        const { user } = land("/game/1/hades");
        await heading(/^Welcome to PlayRates,/);
        expect(where()).toBe("/welcome");
        await user.click(
            await screen.findByRole("link", { name: /^Go to The Witcher/ })
        );
        expect(where()).toBe("/game/1/hades");
    });

    it("leaves the terms and the privacy policy open to them", () => {
        land("/privacy");
        expect(where()).toBe("/privacy");
    });

    it("sends someone who's done it to where they were heading", () => {
        auth.user = buildProfile({ username: "olduser" });
        land();
        expect(where()).toBe("/user/olduser");
    });

    it("sends them to the page they joined from, if there was one", () => {
        rememberJoinedFrom("/community");
        auth.user = buildProfile();
        land();
        expect(where()).toBe("/community");
    });

    it("sends a visitor to log in", () => {
        auth.user = null;
        land();
        expect(where()).toBe("/login");
    });

    it("shows nothing until it's known who's here", () => {
        auth.isLoading = true;
        auth.user = null;
        land();
        expect(where()).toBe("/welcome");
        expect(screen.queryByRole("heading")).toBeNull();
    });

    it("asks a Google sign-up for a username and the terms first", async () => {
        auth.user = buildProfile({ onboardedAt: null, usernameChosenAt: null });
        const { user } = land();
        await heading("Pick your username");
        const go = screen.getByRole("button", { name: "Continue" });
        await user.type(screen.getByLabelText("Username"), "sam_plays");
        await screen.findByText(/is free/);
        expect(go).toBeDisabled();
        await user.click(screen.getByRole("checkbox", { name: /terms/i }));
        await user.click(go);
        await waitFor(() =>
            expect(writes).toEqual([
                `profile ${JSON.stringify({ username: "sam_plays" })}`,
            ])
        );
    });
});

describe("a log-in saved in the browser", () => {
    const EMAIL = "sam@example.com";
    const field = async () => {
        auth.user = buildProfile({ onboardedAt: null, usernameChosenAt: null });
        const { user } = land();
        await heading("Pick your username");
        return { user, box: screen.getByLabelText("Username") };
    };

    it("isn’t taken for the username it’s filled in as", async () => {
        const { box } = await field();
        // As a browser fills it, then as a password manager does.
        fireEvent.input(box, {
            target: { value: EMAIL },
            inputType: "insertReplacementText",
        });
        expect(box).toHaveValue("");
        fireEvent.input(box, { target: { value: EMAIL } });
        expect(box).toHaveValue("");
    });

    it("leaves an email somebody types to the field’s own error", async () => {
        const { user, box } = await field();
        await user.type(box, EMAIL);
        expect(box).toHaveValue(EMAIL);
        expect(await screen.findByText(/letters, numbers/i)).toBeVisible();
    });
});

describe("an admin's walk through", () => {
    it("opens any route and saves nothing", async () => {
        auth.user = buildProfile({ username: "boss", isAdmin: true });
        const { user } = land("/welcome?preview=played");
        await heading("What have you played?");
        await press(user, "Hades");
        await press(user, "Add 1 game");
        const meter = await screen.findByRole("slider");
        meter.focus();
        await user.keyboard("{End}");
        await press(user, "Continue");
        await theEnd(user);
        await user.click(
            screen.getByRole("link", { name: "Go to my profile" })
        );
        expect(where()).toBe("/admin/design");
        expect(writes).toEqual([]);
        expect(events).toEqual([]);
        expect(saved.aim).toBeNull();
    }, 20_000);

    it("is nothing to anybody else", () => {
        auth.user = buildProfile({ username: "olduser" });
        land("/welcome?preview=played");
        expect(where()).toBe("/user/olduser");
    });

    it("puts the last pick back when they come back to pick again", async () => {
        sessionStorage.setItem("pr_welcome_spun", "20");
        saved = { aim: "backlog", step: "spin", genres: [] };
        logs = [
            { id: 10, gameId: 1, status: "backlog" },
            { id: 20, gameId: 2, status: "playing" },
        ];
        land();
        await heading("Let us pick your next game");
        expect(writes).toEqual(['log 20 {"status":"backlog"}']);
        // Both are in it, and it isn't put back twice.
        expect(logs.every((log) => log.status === "backlog")).toBe(true);
        expect(sessionStorage.getItem("pr_welcome_spun")).toBeNull();
    });

    it("shows the game picked to play first, among the rest of the backlog", async () => {
        saved = { aim: "backlog", step: "look", genres: [] };
        logs = [
            { id: 10, gameId: 1, status: "backlog" },
            { id: 30, gameId: 3, status: "backlog" },
            { id: 20, gameId: 2, status: "playing" },
        ];
        const { container } = land();
        const titles = () =>
            [
                ...container.querySelectorAll(
                    "ul.grid-cols-4:not(:has(button)) img"
                ),
            ].map((img) => img.getAttribute("alt"));
        await waitFor(() =>
            expect(titles().slice(0, 3)).toEqual(["Celeste", "Hades", "Portal"])
        );
    });
});
