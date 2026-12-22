import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { SheetImportInput, SheetMatch } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import SheetImportModal from "./SheetImportModal";
import { importedMessage, sheetProblem } from "./sheetCopy";

const API = "http://localhost:3000/api/v1";

const SHEET = [
    "Name\tStatus\tScore\tNotes",
    "Hades\tBeaten\t4.5\tloved it",
    "Celest\tWant\t\t",
    "Nothing Real\tBeaten\t\t",
].join("\n");

const game = (id: number, title: string) => ({
    id,
    title,
    coverUrl: null,
    releaseDate: "2020-01-01",
});

const sheetApi = () => {
    let sent: SheetImportInput | null = null;
    let asked: string[] = [];
    server.use(
        http.post(`${API}/me/import/sheet/match`, async ({ request }) => {
            asked = ((await request.json()) as { titles: string[] }).titles;
            const matches: SheetMatch[] = [
                { game: game(1, "Hades"), sure: true, logged: false },
                { game: game(2, "Celeste"), sure: false, logged: false },
                { game: null, sure: false, logged: false },
            ];
            return HttpResponse.json(matches);
        }),
        http.post(`${API}/me/import/sheet`, async ({ request }) => {
            sent = (await request.json()) as SheetImportInput;
            return HttpResponse.json({ added: 2, updated: 0, skipped: 0 });
        })
    );
    return { sent: () => sent, asked: () => asked };
};

const pick = async (text: string, name = "games.tsv") => {
    const onClose = vi.fn();
    renderWithProviders(<SheetImportModal onClose={onClose} />);
    // A drop isn't held to the picker's accept list.
    const user = userEvent.setup({ applyAccept: false });
    await user.upload(
        screen.getByLabelText(/Choose a file/),
        new File([text], name)
    );
    return { user, onClose };
};

const toMapping = async () => {
    const opened = await pick(SHEET);
    await screen.findByRole("heading", { name: "Which column is which?" });
    return opened;
};

/** Columns, then statuses, then ratings: this sheet has no consoles. */
const toLastStep = async () => {
    const opened = await toMapping();
    await opened.user.click(screen.getByRole("button", { name: "Next" }));
    await opened.user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", {
        name: "What are your ratings out of?",
    });
    return opened;
};

describe("SheetImportModal", () => {
    it("guesses each column from its name, then each status word's shelf and the rating scale, a step at a time", async () => {
        const { user } = await toMapping();
        expect(
            screen.getByRole("list", { name: "Setting up your import" })
        ).toHaveTextContent("Columns, nowStatusesRatings");
        expect(screen.getByRole("button", { name: "Name" })).toHaveTextContent(
            "Game name"
        );
        expect(screen.getByRole("button", { name: "Score" })).toHaveTextContent(
            "Rating"
        );
        const notes = screen.getByRole("button", { name: "Notes" });
        expect(notes).toHaveTextContent("Leave out");
        expect(notes).toHaveClass("border-dashed");

        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(
            await screen.findByRole("heading", {
                name: "Where does each status go?",
            })
        ).toHaveFocus();
        expect(
            screen.getByRole("button", { name: "Beaten" })
        ).toHaveTextContent("Played, finished");
        expect(screen.getByRole("button", { name: "Want" })).toHaveTextContent(
            "Wishlist"
        );

        await user.click(screen.getByRole("button", { name: "Next" }));
        const outOf = await screen.findByLabelText("Your ratings are out of");
        expect(outOf).toHaveValue(5);
        expect(screen.getByRole("button", { name: "5" })).toHaveAttribute(
            "aria-pressed",
            "true"
        );
        expect(
            screen.getByRole("list", { name: "Your ratings on PlayRates" })
        ).toHaveTextContent("4.59/10");

        await user.click(screen.getByRole("button", { name: "100" }));
        expect(outOf).toHaveValue(100);
        expect(
            screen.getByRole("list", { name: "Your ratings on PlayRates" })
        ).toHaveTextContent("4.50.5/10");

        await user.clear(outOf);
        await user.type(outOf, "4.5");
        expect(
            screen.getByRole("list", { name: "Your ratings on PlayRates" })
        ).toHaveTextContent("4.510/10");

        await user.clear(outOf);
        expect(screen.getByText("Type a number above 0.")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Find my games" })
        ).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "Back" }));
        expect(
            await screen.findByRole("heading", {
                name: "Where does each status go?",
            })
        ).toBeInTheDocument();
    });

    it("finds the games, ticks every one found and adds what's ticked", async () => {
        const api = sheetApi();
        const { user, onClose } = await toLastStep();
        await user.click(screen.getByRole("button", { name: "Find my games" }));

        await screen.findByText("We found 2 of your 3 games.");
        expect(api.asked()).toEqual(["Hades", "Celest", "Nothing Real"]);
        expect(screen.getByText("Is this right?")).toBeInTheDocument();
        expect(screen.getByText("Not found")).toBeInTheDocument();
        expect(screen.getByRole("switch", { name: "Add Hades" })).toBeChecked();
        expect(
            screen.getByRole("switch", { name: "Add Celeste" })
        ).toBeChecked();
        expect(
            screen.getByRole("switch", { name: "Add Nothing Real" })
        ).toBeDisabled();

        await user.click(
            screen.getByRole("button", { name: "Import 2 games" })
        );

        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(api.sent()).toEqual({
            games: [
                {
                    gameId: 2,
                    status: "wishlist",
                    playedStatus: null,
                    rating: null,
                    hours: null,
                    system: null,
                    startDate: null,
                    finishDate: null,
                },
                {
                    gameId: 1,
                    status: "played",
                    playedStatus: "finished",
                    rating: 9,
                    hours: null,
                    system: null,
                    startDate: null,
                    finishDate: null,
                },
            ],
        });
    });

    it("goes back from the games to the last step, with every choice kept", async () => {
        sheetApi();
        const { user } = await toMapping();
        await user.click(screen.getByRole("button", { name: "Next" }));
        await user.click(screen.getByRole("button", { name: "Want" }));
        await user.click(screen.getByRole("option", { name: "Backlog" }));
        await user.click(screen.getByRole("button", { name: "Next" }));
        await user.click(screen.getByRole("button", { name: "Find my games" }));
        await screen.findByText("We found 2 of your 3 games.");

        await user.click(screen.getByRole("button", { name: "Back" }));
        expect(
            await screen.findByRole("heading", {
                name: "What are your ratings out of?",
            })
        ).toHaveFocus();
        await user.click(screen.getByRole("button", { name: "Back" }));
        expect(screen.getByRole("button", { name: "Want" })).toHaveTextContent(
            "Backlog"
        );
    });

    it("won't go on without a column of names", async () => {
        const { user } = await toMapping();
        await user.click(screen.getByRole("button", { name: "Name" }));
        await user.click(screen.getByRole("option", { name: /Leave out/ }));
        expect(
            screen.getByText("Choose the column with your games’ names.")
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });

    it("says when a sheet has no rows", async () => {
        await pick("Just a header");
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "We couldn’t find any rows in that."
        );
    });

    it("says when a file isn't one it can read", async () => {
        await pick("x", "games.numbers");
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "That kind of file can’t be read here."
        );
    });

    it("asks before closing once something's been chosen", async () => {
        const { user, onClose } = await toMapping();
        await user.keyboard("{Escape}");
        const ask = await screen.findByRole("dialog", {
            name: "Stop importing?",
        });
        await user.click(
            within(ask).getByRole("button", { name: "Keep editing" })
        );
        expect(onClose).not.toHaveBeenCalled();
    });
});

describe("the import's words", () => {
    it("says what went in", () => {
        expect(importedMessage({ added: 3, updated: 0, skipped: 1 })).toBe(
            "Added 3 games."
        );
        expect(importedMessage({ added: 0, updated: 1, skipped: 0 })).toBe(
            "Filled in 1 game you’d logged already."
        );
        expect(importedMessage({ added: 2, updated: 4, skipped: 0 })).toBe(
            "Added 2 games, filled in 4 you’d logged already."
        );
        expect(importedMessage({ added: 0, updated: 0, skipped: 2 })).toBe(
            "Nothing new: those were all on your shelves already."
        );
    });

    it("refuses a sheet past the limit", () => {
        const rows = Array.from({ length: 2001 }, () => ["x"]);
        expect(sheetProblem({ headers: ["Name"], rows })).toMatch(
            /more than 2,000/
        );
        expect(sheetProblem({ headers: ["Name"], rows: [["x"]] })).toBeNull();
    });
});

describe("when finding fails", () => {
    it("says so under the button, once, and lets them try again", async () => {
        server.use(
            http.post(`${API}/me/import/sheet/match`, () =>
                HttpResponse.json({ error: { code: "x" } }, { status: 500 })
            )
        );
        const { user } = await toLastStep();
        await user.click(screen.getByRole("button", { name: "Find my games" }));
        expect(
            await screen.findByText(
                "Finding your games stopped part way. Try again."
            )
        ).toBeInTheDocument();
        await new Promise((r) => setTimeout(r, 50));
        expect(screen.queryByText("That didn’t save. Try again.")).toBeNull();
        expect(
            screen.getByRole("button", { name: "Find my games" })
        ).toBeEnabled();
    });
});
