import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { PickCandidate } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import PickNextPopup from "./PickNextPopup";

const API = "http://localhost:3000/api/v1";

const cover = (id: number) => `https://x.test/${id}.jpg`;

const candidate = (
    id: number,
    title: string,
    extra: Partial<PickCandidate> = {}
): PickCandidate => ({
    game: {
        id,
        slug: title.toLowerCase(),
        title,
        coverUrl: cover(id),
        artworkUrl: null,
        releaseDate: "2020-01-01",
    },
    hype: null,
    backlogLogId: null,
    sources: [{ kind: "backlog" }],
    ...extra,
});

const HADES = candidate(1, "Hades", { hype: 5, backlogLogId: 11 });
const PORTAL = candidate(2, "Portal", {
    sources: [{ kind: "list", id: 7, name: "Replays" }],
});

/** What a row of the draw says beside its name. */
const row = async (name: string) =>
    (await screen.findByText(name)).closest("li")?.textContent;

const api = (byLists: Record<string, PickCandidate[]>) => {
    const asked: string[] = [];
    const sent: { patch?: unknown; create?: unknown } = {};
    server.use(
        http.get(`${API}/me/pick`, ({ request }) => {
            const lists = new URL(request.url).searchParams.get("lists") ?? "";
            asked.push(lists);
            return HttpResponse.json({ data: byLists[lists] ?? [] });
        }),
        http.get(`${API}/me/lists`, () =>
            HttpResponse.json([
                {
                    id: 7,
                    name: "Replays",
                    colour: null,
                    visibility: "private",
                    gameCount: 1,
                    hasGame: false,
                    covers: [{ id: 2, title: "Portal", coverUrl: null }],
                },
                {
                    id: 8,
                    name: "Empty one",
                    colour: null,
                    visibility: "private",
                    gameCount: 0,
                    hasGame: false,
                },
            ])
        ),
        http.patch(`${API}/me/logs/:logId`, async ({ request, params }) => {
            sent.patch = { logId: params.logId, body: await request.json() };
            return HttpResponse.json({});
        }),
        http.post(`${API}/me/logs`, async ({ request }) => {
            sent.create = await request.json();
            return HttpResponse.json({}, { status: 201 });
        })
    );
    return { asked, sent };
};

const withSystems = () =>
    server.use(
        http.get(`${API}/platforms/systems`, () =>
            HttpResponse.json({
                data: [
                    ["steam", "Steam", "steam"],
                    ["playstation-5", "PlayStation 5", "playstation"],
                ].map(([slug, displayName, platformSlug], i) => ({
                    slug,
                    displayName,
                    platformSlug,
                    sortOrder: i,
                })),
            })
        )
    );

describe("PickNextPopup", () => {
    beforeEach(() => {
        // Still, so the reel lands at once.
        vi.spyOn(window, "matchMedia").mockImplementation(
            (query: string) =>
                ({
                    matches: query.includes("reduced-motion"),
                    addEventListener: () => {},
                    removeEventListener: () => {},
                }) as unknown as MediaQueryList
        );
    });
    afterEach(() => vi.restoreAllMocks());

    it("always picks from the backlog, offers the only game on it with its hype, and moves it to Playing", async () => {
        const { sent } = api({ "": [HADES] });
        const onClose = vi.fn();
        const user = userEvent.setup();
        renderWithProviders(<PickNextPopup onClose={onClose} />);

        await waitFor(async () =>
            expect(await row("Your backlog")).toContain("1 game")
        );
        // Always in: there's no taking it out.
        expect(screen.getByText("Your backlog")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /^Remove/ })
        ).not.toBeInTheDocument();

        // One game is nothing to spin through.
        expect(
            screen.queryByRole("button", { name: "Spin" })
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole("dialog", { name: "Play this one?" })
        ).toBeInTheDocument();
        expect(screen.getByRole("img", { name: "Hades" })).toBeVisible();
        expect(
            screen.getByRole("img", { name: "5 of 5 flames" })
        ).toBeVisible();

        await user.click(screen.getByRole("button", { name: "Play this one" }));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(sent.patch).toEqual({
            logId: "11",
            body: { status: "playing", startDate: expect.any(String) },
        });
    });

    it("adds a list through its own step, and starts a new Playing log for one of its games", async () => {
        const { asked, sent } = api({ "": [HADES], "7": [HADES, PORTAL] });
        const onClose = vi.fn();
        const user = userEvent.setup();
        renderWithProviders(<PickNextPopup onClose={onClose} />);

        await user.click(
            await screen.findByRole("button", { name: "Choose lists" })
        );
        // A list with nothing on it isn't offered.
        expect(
            screen.queryByRole("checkbox", { name: /Empty one/ })
        ).not.toBeInTheDocument();
        await user.click(screen.getByRole("checkbox", { name: /Replays/ }));
        await user.click(screen.getByRole("button", { name: "Done" }));

        await waitFor(async () =>
            expect(await row("Replays")).toContain("1 game")
        );
        expect(asked).toContain("7");
        expect(
            screen.getByRole("button", { name: "Remove Replays" })
        ).toBeVisible();

        // Hades weighs 16 to Portal's 4, so the top fifth is Portal.
        vi.spyOn(Math, "random").mockReturnValue(0.9);
        await user.click(screen.getByRole("button", { name: "Spin" }));
        expect(await screen.findByText("From “Replays”")).toBeVisible();

        // Never the same game twice running.
        await user.click(screen.getByRole("button", { name: "Spin again" }));
        expect(
            await screen.findByRole("heading", { name: "Hades" })
        ).toHaveFocus();
        expect(
            screen.getByRole("dialog", { name: "Hades" })
        ).toBeInTheDocument();

        // And again from the same draw, with no going back to the lists.
        expect(
            screen.queryByRole("button", { name: "Change lists" })
        ).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Spin again" }));
        expect(await screen.findByText("From “Replays”")).toBeVisible();

        await user.click(screen.getByRole("button", { name: "Play this one" }));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(sent.create).toEqual({
            gameId: 2,
            status: "playing",
            startDate: expect.any(String),
        });
    });

    it("narrows the draw to the platforms ticked, starting from all of it", async () => {
        api({
            "": [
                candidate(1, "Hades", {
                    backlogLogId: 11,
                    backlogLogs: [
                        { id: 11, system: "steam", hype: null },
                        { id: 12, system: "playstation-5", hype: null },
                    ],
                }),
                candidate(3, "Celeste", {
                    backlogLogId: 13,
                    backlogLogs: [{ id: 13, system: "steam", hype: null }],
                }),
            ],
        });
        withSystems();
        const user = userEvent.setup();
        renderWithProviders(<PickNextPopup onClose={vi.fn()} />);
        const filter = await screen.findByRole("button", {
            name: "Platform",
        });
        expect(filter).toHaveTextContent("All");
        expect(await row("Your backlog")).toContain("2 games");

        await user.click(filter);
        await user.click(screen.getByRole("option", { name: /PlayStation 5/ }));
        expect(await row("Your backlog")).toContain("1 game");
        expect(screen.getByRole("img", { name: "Hades" })).toBeVisible();
    });

    it("counts what the backlog and each list bring on the platform chosen, a nought in red", async () => {
        const onSteam = candidate(2, "Portal", {
            sources: [{ kind: "list", id: 7, name: "Replays" }],
            backlogLogs: [],
            systems: ["steam"],
        });
        const onBoth = candidate(1, "Hades", {
            backlogLogId: 11,
            backlogLogs: [
                { id: 11, system: "steam", hype: null },
                { id: 12, system: "playstation-5", hype: null },
            ],
        });
        api({ "": [onBoth], "7": [onBoth, onSteam] });
        withSystems();
        const user = userEvent.setup();
        renderWithProviders(<PickNextPopup onClose={vi.fn()} />);

        await user.click(
            await screen.findByRole("button", { name: "Platform" })
        );
        await user.click(screen.getByRole("option", { name: /PlayStation 5/ }));
        await user.click(screen.getByRole("button", { name: "Choose lists" }));

        const list = await screen.findByRole("checkbox", { name: /Replays/ });
        await waitFor(() =>
            expect(list.closest("label, li")).toHaveTextContent("0 games")
        );
        expect(screen.getByText("0 games")).toHaveClass("text-danger");

        await user.click(list);
        await user.click(screen.getByRole("button", { name: "Done" }));
        expect(await row("Replays")).toContain("0 games");
        expect(await row("Your backlog")).toContain("1 game");
        expect(screen.queryByText(/on that platform/)).not.toBeInTheDocument();
    });

    it("takes a list back out", async () => {
        api({ "": [HADES], "7": [HADES, PORTAL] });
        const user = userEvent.setup();
        renderWithProviders(<PickNextPopup onClose={vi.fn()} />);
        await user.click(
            await screen.findByRole("button", { name: "Choose lists" })
        );
        await user.click(screen.getByRole("checkbox", { name: /Replays/ }));
        await user.click(screen.getByRole("button", { name: "Done" }));
        await user.click(
            await screen.findByRole("button", { name: "Remove Replays" })
        );
        await waitFor(() =>
            expect(screen.queryByText("Replays")).not.toBeInTheDocument()
        );
        expect(
            screen.getByRole("button", { name: "Choose lists" })
        ).toBeVisible();
    });

    it("says so when there's nothing to pick from", async () => {
        api({});
        renderWithProviders(<PickNextPopup onClose={vi.fn()} />);
        expect(
            await screen.findByText(/Nothing to pick from yet/)
        ).toBeVisible();
        expect(screen.getByRole("button", { name: "Spin" })).toBeDisabled();
    });
});
