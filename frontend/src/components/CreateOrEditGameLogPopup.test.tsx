import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { fromPlainText, type RichTextDoc } from "@playrates/shared";
import { server } from "../test/msw/server";
import { buildGameLog, buildProfile } from "../test/msw/handlers";
import {
    createTestQueryClient,
    renderWithProviders,
} from "../test/renderWithProviders";
import { queryKeys } from "../api";
import ToastStack from "./feedback/ToastStack";
import CreateOrEditGameLogPopup from "./CreateOrEditGameLogPopup";

vi.mock("../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));
// The editor itself is its own tests; here it only has to be typed in.
vi.mock("./gamelog/ReviewEditor", () => ({
    default: ({
        initial,
        onChange,
    }: {
        initial: RichTextDoc | null;
        onChange: (doc: RichTextDoc) => void;
    }) => (
        <textarea
            aria-label="Review"
            defaultValue={initial ? "kept" : ""}
            onChange={(e) => onChange(fromPlainText(e.target.value)!)}
        />
    ),
}));

const API = "http://localhost:3000/api/v1";
const nothingLogged = { logs: [], rollup: null };

let writes: string[];

beforeEach(() => {
    writes = [];
    server.use(
        http.get(`${API}/me/logs`, () => HttpResponse.json(nothingLogged)),
        http.post(`${API}/me/logs`, () => {
            writes.push("create");
            return HttpResponse.json(buildGameLog({ id: 31 }));
        }),
        http.put(`${API}/me/logs/:id`, ({ params }) => {
            writes.push(`update ${String(params.id)}`);
            return HttpResponse.json(buildGameLog({ id: 31 }));
        })
    );
});

const open = (queryClient = createTestQueryClient()) => {
    const onClose = vi.fn();
    renderWithProviders(
        <>
            <CreateOrEditGameLogPopup gameId={1} onClose={onClose} />
            <ToastStack />
        </>,
        { queryClient }
    );
    return onClose;
};

/** Opens a part of the form that waits behind a press. */
const section = (name: RegExp) =>
    userEvent.click(screen.getByRole("button", { name }));

const save = () => screen.getByRole("button", { name: "Save entry" });

describe("CreateOrEditGameLogPopup", () => {
    it("can't be saved when your logs didn't load, and asks for them again", async () => {
        let broken = true;
        server.use(
            http.get(`${API}/me/logs`, () =>
                broken
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json(nothingLogged)
            )
        );
        const onClose = open();

        expect(
            await screen.findByText("Your log didn’t load")
        ).toBeInTheDocument();
        expect(save()).toBeDisabled();
        expect(onClose).not.toHaveBeenCalled();

        broken = false;
        await userEvent.click(
            screen.getByRole("button", { name: "Try again" })
        );
        await waitFor(() => expect(save()).toBeEnabled());
        expect(screen.queryByText("Your log didn’t load")).toBeNull();
    });

    it("starts with no status, and asks for one before it saves", async () => {
        open();
        await waitFor(() => expect(save()).toBeEnabled());
        for (const name of ["Playing", "Backlog", "Wishlist"]) {
            expect(screen.getByRole("button", { name })).toHaveAttribute(
                "aria-pressed",
                "false"
            );
        }
        await userEvent.click(save());
        expect(screen.getByRole("alert")).toHaveTextContent(
            "Choose Played, Playing, Backlog or Wishlist first."
        );
        expect(writes).toEqual([]);

        await userEvent.click(screen.getByRole("button", { name: "Playing" }));
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("keeps a review that didn't send, and sends it again without a second log", async () => {
        let broken = true;
        server.use(
            http.put(`${API}/me/logs/:id/review`, ({ params }) => {
                writes.push(`review ${String(params.id)}`);
                return broken
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json({});
            })
        );
        const onClose = open();
        await waitFor(() => expect(save()).toBeEnabled());
        await userEvent.click(screen.getByRole("button", { name: "Playing" }));
        await section(/^Review/);
        await userEvent.type(screen.getByLabelText("Review"), "Loved it");
        await userEvent.click(save());

        expect(
            await screen.findByText("Entry saved, but your note didn’t send")
        ).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByLabelText("Review")).toHaveValue("kept");

        broken = false;
        await waitFor(() => expect(save()).toBeEnabled());
        await userEvent.click(save());
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(writes).toEqual([
            "create",
            "review 31",
            "update 31",
            "review 31",
        ]);
    });

    it("moves to the tab that can't be saved, and says why there", async () => {
        const logs = [
            buildGameLog({ id: 1 }),
            // More achievements done than there are.
            buildGameLog({
                id: 2,
                platform: "playstation",
                system: "ps5",
                achievementsCompleted: 5,
                achievementsTotal: 3,
            }),
        ].map((log) => ({ ...log, review: null }));
        server.use(
            http.get(`${API}/me/logs`, () =>
                HttpResponse.json({ logs, rollup: null })
            )
        );
        open();
        const tabs = await screen.findAllByRole("tab");
        const played = () => screen.getByLabelText("Hours played");
        await section(/^Details/);
        await userEvent.click(tabs[1]!);
        await userEvent.type(played(), "1");
        await userEvent.click(tabs[0]!);
        await userEvent.type(played(), "1");
        // Closed again: the problem opens the part it's in.
        await section(/^Details/);
        await userEvent.click(screen.getByRole("button", { name: "Save all" }));

        const why = "Completed achievements can’t exceed the total.";
        expect(await screen.findByText(why)).toBeInTheDocument();
        expect(tabs[1]).toHaveAttribute("aria-selected", "true");
        expect(played()).toBeInTheDocument();
        expect(writes).toEqual([]);

        // It's about that tab, so it goes when you leave it.
        await userEvent.click(tabs[0]!);
        expect(screen.queryByText(why)).toBeNull();
    });

    const shelved = (status: "backlog" | "wishlist") => ({
        gameId: 1,
        logs: [
            {
                ...buildGameLog({
                    id: 5,
                    status,
                    playedStatus: null,
                    rating: null,
                    hoursPlayed: null,
                }),
                review: null,
            },
        ],
        rollup: null,
    });
    const plate = (name: string) => screen.getByRole("button", { name });

    /* Moved to the wishlist and opened again, it still said Backlog, so
       choosing Backlog to put it back changed nothing. */
    it("opens on the log as it is now, not as it was last seen", async () => {
        const client = createTestQueryClient();
        client.setQueryData(
            queryKeys.gameLogs.mineForGame(1),
            shelved("backlog")
        );
        await client.invalidateQueries();
        server.use(
            http.get(`${API}/me/logs`, () =>
                HttpResponse.json(shelved("wishlist"))
            )
        );
        const onClose = open(client);
        expect(save()).toBeDisabled();
        await waitFor(() => expect(save()).toBeEnabled());
        expect(plate("Wishlist")).toHaveAttribute("aria-pressed", "true");

        await userEvent.click(plate("Backlog"));
        await userEvent.click(save());
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(writes).toEqual(["update 5"]);
    });

    it("won't open on an old copy when the log can't be checked", async () => {
        const client = createTestQueryClient();
        client.setQueryData(
            queryKeys.gameLogs.mineForGame(1),
            shelved("backlog")
        );
        await client.invalidateQueries();
        server.use(
            http.get(
                `${API}/me/logs`,
                () => new HttpResponse(null, { status: 500 })
            )
        );
        open(client);
        expect(
            await screen.findByText("Your log didn’t load")
        ).toBeInTheDocument();
        expect(save()).toBeDisabled();
    });

    it("asks a backlog or wishlist game for its platform outright, and no hours", async () => {
        server.use(
            http.get(`${API}/me/logs`, () =>
                HttpResponse.json(shelved("backlog"))
            )
        );
        open();
        await waitFor(() => expect(save()).toBeEnabled());
        const platform = () => screen.queryByLabelText("Platform");
        const details = () =>
            screen.queryByRole("button", { name: /^Details/ });

        for (const shelf of ["Backlog", "Wishlist"]) {
            await userEvent.click(plate(shelf));
            expect(platform()).toBeInTheDocument();
            expect(details()).toBeNull();
            expect(screen.queryByLabelText("Hours to beat")).toBeNull();
        }

        await userEvent.click(plate("Playing"));
        await userEvent.click(details()!);
        expect(screen.getByLabelText("Hours to beat")).toBeInTheDocument();
        expect(screen.getAllByLabelText("Platform")).toHaveLength(1);
    });

    it("says what's in a closed section, and rates and clears from the top", async () => {
        server.use(
            http.get(`${API}/me/logs`, () =>
                HttpResponse.json({
                    gameId: 1,
                    logs: [
                        {
                            ...buildGameLog({
                                id: 5,
                                status: "playing",
                                playedStatus: null,
                                rating: 8,
                                hoursPlayed: 41,
                                startDate: null,
                                achievementsCompleted: null,
                                achievementsTotal: null,
                            }),
                            review: null,
                        },
                    ],
                    rollup: null,
                })
            )
        );
        open();
        expect(
            await screen.findByRole("button", { name: /^Details.*41h/ })
        ).toHaveAttribute("aria-expanded", "false");
        const rating = () =>
            screen.getByRole("slider", { name: "Your rating" });
        expect(rating()).toHaveAttribute("aria-valuetext", "8");
        await userEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(rating()).toHaveAttribute("aria-valuetext", "Not rated");
        expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
    });
});
