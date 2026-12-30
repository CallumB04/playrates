import { lazy, Suspense } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    act,
    fireEvent,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { wrappedVersion, type MyProfile } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { buildProfile } from "../../test/msw/handlers";
import { buildWrapped } from "../../test/wrapped";
import { renderWithProviders } from "../../test/renderWithProviders";
import WrappedPage from "./WrappedPage";
import WrappedRoute from "./WrappedRoute";

const API = "http://localhost:3000/api/v1";

const auth = vi.hoisted(() => ({
    user: null as MyProfile | null,
    openSignup: () => {},
}));
vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: auth.user }),
}));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: auth.openSignup, openLogin: vi.fn() }),
}));

const serve = (wrapped = buildWrapped()) =>
    server.use(
        http.get(`${API}/users/:username/wrapped/:year`, () =>
            HttpResponse.json(wrapped)
        )
    );

const open = (route = "/user/tester/wrapped/2026") =>
    renderWithProviders(
        <Routes>
            <Route
                path="/user/:username/wrapped/:year"
                element={<WrappedPage />}
            />
            <Route path="/user/:username" element={<p>Profile page</p>} />
        </Routes>,
        { route }
    );

/** The slide on screen, by its place in the story. */
const slide = () => screen.getByRole("region", { name: /of \d+$/ });
const at = (place: string) =>
    expect(screen.getByRole("region", { name: place })).toBeInTheDocument();

afterEach(() => {
    auth.user = null;
    vi.useRealTimers();
});

describe("WrappedRoute", () => {
    it("opens the story when loaded lazily, as App.tsx loads it", async () => {
        const Lazy = lazy(() => Promise.resolve({ default: WrappedRoute }));
        serve();
        renderWithProviders(
            <Suspense fallback={null}>
                <Routes>
                    <Route
                        path="/user/:username/wrapped/:year"
                        element={<Lazy />}
                    />
                </Routes>
            </Suspense>,
            { route: "/user/tester/wrapped/2026" }
        );
        expect(
            await screen.findByRole("heading", {
                level: 2,
                name: "tester’s PlayRates Wrapped 2026",
            })
        ).toBeInTheDocument();
    });
});

describe("WrappedPage", () => {
    it("starts at the visitor's intro and moves on and back with the buttons", async () => {
        serve();
        open();
        expect(
            await screen.findByRole("heading", {
                level: 2,
                name: "tester’s PlayRates Wrapped 2026",
            })
        ).toBeInTheDocument();
        at("1 of 10");

        await userEvent.click(
            screen.getByRole("button", { name: "Next slide" })
        );
        at("2 of 10");
        expect(within(slide()).getByText("24")).toBeInTheDocument();
        expect(within(slide()).getByText("312")).toBeInTheDocument();
        expect(
            within(slide()).getByText(
                "6 finished. More hours than 82% of members."
            )
        ).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole("button", { name: "Previous slide" })
        );
        at("1 of 10");
    });

    it("answers the arrow keys and Space, and goes no further than either end", async () => {
        serve();
        open();
        await screen.findByRole("heading", {
            level: 2,
            name: "tester’s PlayRates Wrapped 2026",
        });

        await userEvent.keyboard("{ArrowLeft}");
        at("1 of 10");
        await userEvent.keyboard("{ArrowRight}");
        at("2 of 10");
        await userEvent.keyboard(" ");
        at("3 of 10");
        for (let i = 0; i < 12; i += 1)
            await userEvent.keyboard("{ArrowRight}");
        at("10 of 10");
        // Nothing to go on to: no Next at the end.
        expect(screen.queryByRole("button", { name: "Next slide" })).toBeNull();
    });

    it("turns on with a tap on the right and back with one on the left", async () => {
        serve();
        open();
        await screen.findByRole("heading", {
            level: 2,
            name: "tester’s PlayRates Wrapped 2026",
        });
        const page = slide().parentElement!;
        page.getBoundingClientRect = () => ({ left: 0, width: 300 }) as DOMRect;

        fireEvent.click(page, { clientX: 250 });
        at("2 of 10");
        fireEvent.click(page, { clientX: 20 });
        at("1 of 10");
    });

    it("skips the slides it has nothing for", async () => {
        serve(
            buildWrapped({
                topPlatform: null,
                topGenre: null,
                longest: null,
                hoursPlayed: 0,
                hoursBeat: null,
            })
        );
        open();
        await screen.findByRole("heading", {
            level: 2,
            name: "tester’s PlayRates Wrapped 2026",
        });
        at("1 of 7");
        await userEvent.keyboard("{ArrowRight}{ArrowRight}");
        expect(
            within(slide()).getByRole("heading", { name: "Busiest month" })
        ).toBeInTheDocument();
        expect(within(slide()).getByText("March")).toBeInTheDocument();
        expect(
            within(slide()).getByText("March: 6 games, the busiest")
        ).toBeInTheDocument();
    });

    it("shows the games behind an answer: the genre's under the genre", async () => {
        serve();
        open();
        await screen.findByRole("region", { name: "1 of 10" });
        for (let i = 0; i < 4; i++) {
            await userEvent.click(
                screen.getByRole("button", { name: "Next slide" })
            );
        }
        at("5 of 10");
        expect(within(slide()).getByText("Role-playing")).toBeInTheDocument();
        const row = within(slide()).getByRole("list");
        expect(
            within(row)
                .getAllByRole("listitem")
                .map((li) => li.textContent)
        ).toEqual(["Game 286 hours", "Game 139 hours", "Game 634 hours"]);
    });

    it("says when the first was started and the last finished", async () => {
        serve();
        open();
        await screen.findByRole("region", { name: "1 of 10" });
        for (let i = 0; i < 6; i++) {
            await userEvent.click(
                screen.getByRole("button", { name: "Next slide" })
            );
        }
        expect(
            within(slide()).getByText("Started 4 January")
        ).toBeInTheDocument();
        expect(
            within(slide()).getByText("Finished 2 December")
        ).toBeInTheDocument();
    });

    it("ends on the games rated lowest, after the highest", async () => {
        serve();
        open();
        await screen.findByRole("region", { name: "1 of 10" });
        for (let i = 0; i < 8; i++) {
            await userEvent.click(
                screen.getByRole("button", { name: "Next slide" })
            );
        }
        expect(
            within(slide()).getByRole("heading", {
                name: "tester’s least favourite games of 2026",
            })
        ).toBeInTheDocument();
        expect(within(slide()).getByText("Game 8")).toBeInTheDocument();
    });

    it("never moves on by itself", async () => {
        serve();
        open();
        await screen.findByRole("heading", {
            level: 2,
            name: "tester’s PlayRates Wrapped 2026",
        });
        vi.useFakeTimers();
        act(() => vi.advanceTimersByTime(120_000));
        at("1 of 10");
    });

    it("goes back to the profile on Escape", async () => {
        serve();
        open();
        await screen.findByRole("heading", {
            level: 2,
            name: "tester’s PlayRates Wrapped 2026",
        });
        await userEvent.keyboard("{Escape}");
        expect(await screen.findByText("Profile page")).toBeInTheDocument();
    });

    it("ends on the year, and shares its picture with the viewer's invite on the link", async () => {
        auth.user = buildProfile({ username: "kai" });
        const wrapped = buildWrapped();
        serve(wrapped);
        open();
        await screen.findByRole("heading", {
            level: 2,
            name: "tester’s PlayRates Wrapped 2026",
        });
        for (let i = 0; i < 9; i += 1) await userEvent.keyboard("{ArrowRight}");

        const src = `http://localhost:3000/api/v1/wrapped/tester/2026/image.png?layout=story&v=${encodeURIComponent(wrappedVersion(wrapped))}`;
        // The year is drawn on the slide itself; the drawn picture, slow to
        // make, is fetched for the share sheet alone.
        expect(
            [...slide().querySelectorAll("img")].map((img) =>
                img.getAttribute("src")
            )
        ).not.toContain(src);
        expect(
            screen.getByRole("link", { name: "See your own 2026" })
        ).toHaveAttribute("href", "/user/kai/wrapped/2026");

        await userEvent.click(screen.getByRole("button", { name: "Share" }));
        const sheet = await screen.findByRole("dialog", {
            name: "Share tester’s PlayRates Wrapped",
        });
        expect(
            [...sheet.querySelectorAll("img")].map((img) =>
                img.getAttribute("src")
            )
        ).toContain(src);
        expect(
            within(sheet).getByText(/\/user\/tester\/wrapped\/2026\?ref=kai$/)
        ).toBeInTheDocument();
    });

    it("asks for an admin's picture with their sign-in, and shares that one", async () => {
        const createUrl = vi
            .spyOn(URL, "createObjectURL")
            .mockReturnValue("blob:picture");
        vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
        server.use(
            http.get(
                `${API}/wrapped/tester/2026/image.png`,
                () =>
                    new HttpResponse(new Uint8Array([1]), {
                        headers: { "content-type": "image/png" },
                    })
            )
        );
        auth.user = buildProfile({ username: "tester", isAdmin: true });
        serve();
        open();
        await screen.findByRole("region", { name: /^1 of/ });
        for (let i = 0; i < 9; i += 1) await userEvent.keyboard("{ArrowRight}");
        await userEvent.click(screen.getByRole("button", { name: "Share" }));
        const sheet = await screen.findByRole("dialog");
        await vi.waitFor(() =>
            expect(sheet.querySelector("img")).toHaveAttribute(
                "src",
                "blob:picture"
            )
        );
        await userEvent.click(
            within(sheet).getByRole("button", { name: "Download image" })
        );
        await vi.waitFor(() => expect(createUrl).toHaveBeenCalledTimes(2));
        expect(createUrl.mock.lastCall![0]).toBeInstanceOf(File);
        vi.restoreAllMocks();
    });

    it("doesn't blame a public profile when its picture fails", async () => {
        server.use(
            http.get(
                `${API}/wrapped/tester/2026/image.png`,
                () => new HttpResponse(null, { status: 500 })
            )
        );
        auth.user = buildProfile({ username: "tester", isAdmin: true });
        serve();
        open();
        await screen.findByRole("region", { name: /^1 of/ });
        for (let i = 0; i < 9; i += 1) await userEvent.keyboard("{ArrowRight}");
        await userEvent.click(screen.getByRole("button", { name: "Share" }));
        const sheet = await screen.findByRole("dialog");
        await vi.waitFor(() =>
            expect(sheet.querySelector("img")).toBeInTheDocument()
        );
        fireEvent.error(sheet.querySelector("img")!);
        expect(
            within(sheet).getByText("The picture couldn’t be made just now.")
        ).toBeInTheDocument();
    });

    it("sums the year up in words for a profile that isn't public", async () => {
        server.use(
            http.get(`${API}/profiles/:username`, () =>
                HttpResponse.json(
                    buildProfile({
                        username: "tester",
                        profileVisibility: "friends",
                    })
                )
            )
        );
        serve();
        open();
        await screen.findByRole("heading", {
            level: 2,
            name: "tester’s PlayRates Wrapped 2026",
        });
        for (let i = 0; i < 9; i += 1) await userEvent.keyboard("{ArrowRight}");
        expect(within(slide()).queryByRole("img")).not.toBeInTheDocument();
        expect(within(slide()).getByText("Role-playing")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Sign up to make yours" })
        ).toBeInTheDocument();
    });

    it("tells the owner their year is too thin yet, and where to add dates", async () => {
        auth.user = buildProfile({ username: "tester" });
        serve(buildWrapped({ eligible: false, gamesLogged: 1 }));
        open();
        expect(
            await screen.findByRole("heading", {
                name: "Not enough games from 2026 for a Wrapped yet",
            })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Go to your games" })
        ).toHaveAttribute("href", "/me/games");
        expect(
            screen.queryByRole("button", { name: "Next slide" })
        ).not.toBeInTheDocument();
    });

    it("sends a visitor to a too-thin year back to the profile", async () => {
        serve(buildWrapped({ eligible: false }));
        open();
        expect(
            await screen.findByRole("link", {
                name: "Back to tester’s profile",
            })
        ).toHaveAttribute("href", "/user/tester");
    });

    it("refuses a private profile's year as the profile does", async () => {
        server.use(
            http.get(`${API}/users/:username/wrapped/:year`, () =>
                HttpResponse.json(
                    { error: { code: "profile_private", message: "Private" } },
                    { status: 403 }
                )
            ),
            http.get(`${API}/profiles/:username`, () =>
                HttpResponse.json(
                    buildProfile({
                        username: "tester",
                        profileVisibility: "private",
                    })
                )
            )
        );
        open();
        expect(
            await screen.findByText("tester’s profile is private")
        ).toBeInTheDocument();
        expect(screen.queryByText("24")).not.toBeInTheDocument();
    });

    it("says a year its owner keeps to themself hasn't been shared", async () => {
        server.use(
            http.get(`${API}/users/:username/wrapped/:year`, () =>
                HttpResponse.json(
                    { error: { code: "wrapped_private", message: "Private" } },
                    { status: 403 }
                )
            )
        );
        open();
        expect(
            await screen.findByText("tester hasn’t shared their Wrapped")
        ).toBeInTheDocument();
    });

    it("keeps the link back until its owner lets others see it, then lets them stop", async () => {
        const sent: unknown[] = [];
        server.use(
            http.get(`${API}/profiles/:username`, () =>
                HttpResponse.json(buildProfile({ username: "tester" }))
            ),
            http.put(`${API}/me/wrapped/2026/sharing`, async ({ request }) => {
                sent.push(await request.json());
                return HttpResponse.json({});
            })
        );
        auth.user = buildProfile({ username: "tester" });
        serve(buildWrapped({ shared: false }));
        open();
        await screen.findByRole("region", { name: /^1 of/ });
        for (let i = 0; i < 9; i += 1) await userEvent.keyboard("{ArrowRight}");
        const toggle = screen.getByRole("switch", {
            name: /^Let others see my Wrapped/,
        });
        expect(toggle).not.toBeChecked();

        await userEvent.click(screen.getByRole("button", { name: "Share" }));
        const sheet = await screen.findByRole("dialog");
        expect(within(sheet).queryByText(/\?ref=tester/)).toBeNull();
        await userEvent.click(
            within(sheet).getByRole("button", { name: "Let others see it" })
        );
        expect(
            await within(sheet).findByText(/\?ref=tester/)
        ).toBeInTheDocument();
        expect(toggle).toBeChecked();
        await userEvent.click(
            within(sheet).getByRole("button", { name: /close/i })
        );
        await waitFor(() => expect(sheet).not.toBeInTheDocument());

        await userEvent.click(toggle);
        await waitFor(() =>
            expect(sent).toEqual([{ shared: true }, { shared: false }])
        );
        expect(toggle).not.toBeChecked();
    });

    it("has no switch on someone else's", async () => {
        auth.user = buildProfile({ username: "kai" });
        serve();
        open();
        await screen.findByRole("region", { name: /^1 of/ });
        for (let i = 0; i < 9; i += 1) await userEvent.keyboard("{ArrowRight}");
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    });

    it("notes that a member opened it, and nothing for a visitor", async () => {
        const uses: unknown[] = [];
        server.use(
            http.post(`${API}/me/uses`, async ({ request }) => {
                uses.push(await request.json());
                return new HttpResponse(null, { status: 204 });
            })
        );
        serve();
        const visitor = open();
        await screen.findByRole("region", { name: /of \d+$/ });
        visitor.unmount();
        expect(uses).toEqual([]);

        auth.user = buildProfile({ id: "u9", username: "bee" });
        open();
        await waitFor(() =>
            expect(uses).toEqual([
                { feature: "wrapped", username: "tester", year: 2026 },
            ])
        );
    });

    it("answers 404 for a year with no Wrapped", async () => {
        server.use(
            http.get(`${API}/users/:username/wrapped/:year`, () =>
                HttpResponse.json(
                    { error: { code: "not_found", message: "Not found" } },
                    { status: 404 }
                )
            )
        );
        open();
        expect(
            await screen.findByRole("heading", { name: "Page not found" })
        ).toBeInTheDocument();
    });

    it("answers 404 without asking for a year before the first", async () => {
        open("/user/tester/wrapped/2019");
        expect(
            await screen.findByRole("heading", { name: "Page not found" })
        ).toBeInTheDocument();
    });
});

describe("WrappedPage when it doesn't load", () => {
    it("says so, with a way to try again", async () => {
        server.use(
            http.get(
                `${API}/users/:username/wrapped/:year`,
                () => new HttpResponse(null, { status: 500 })
            )
        );
        open();
        expect(
            await screen.findByText("This Wrapped didn’t load")
        ).toBeInTheDocument();
    });
});
