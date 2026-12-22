import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import ImportGamesButton from "./ImportGamesButton";
// Loaded before the tests rather than inside the first one, whose time
// limit the lazy imports would otherwise eat on a busy run.
import "./ImportChooser";
import "../steam/SteamImportModal";
import "../sheetImport/SheetImportModal";

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: { about: { steam: "" } } }),
}));

const API = "http://localhost:3000/api/v1";

const open = async (steam: boolean) => {
    server.use(
        http.get(`${API}/me/steam`, () =>
            HttpResponse.json({ available: steam })
        )
    );
    const { queryClient } = renderWithProviders(
        <ImportGamesButton>
            {(start) => (
                <button type="button" onClick={start}>
                    Import games
                </button>
            )}
        </ImportGamesButton>
    );
    // Steam's answer arrives after the first render.
    await waitFor(() =>
        expect(queryClient.getQueryData(["steam", "available"])).toBeDefined()
    );
    return userEvent.setup();
};

describe("ImportGamesButton", () => {
    it("asks where from when there's a choice, then opens that import", async () => {
        const user = await open(true);
        await user.click(screen.getByRole("button", { name: "Import games" }));

        const chooser = await screen.findByRole("dialog", {
            name: "Import games",
        });
        expect(chooser).toHaveTextContent("Steam");
        await user.click(screen.getByRole("button", { name: /Spreadsheet/ }));

        expect(
            await screen.findByRole("dialog", { name: "Import a spreadsheet" })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("dialog", { name: "Import games" })
        ).toBeNull();
    });

    it("opens Steam's import from the choice", async () => {
        const user = await open(true);
        await user.click(screen.getByRole("button", { name: "Import games" }));
        await user.click(await screen.findByRole("button", { name: /^Steam/ }));
        expect(
            await screen.findByRole("dialog", { name: "Import from Steam" })
        ).toBeInTheDocument();
    });

    it("still offers Steam where it's off, says so, and points to the spreadsheet", async () => {
        const user = await open(false);
        await user.click(screen.getByRole("button", { name: "Import games" }));
        await user.click(await screen.findByRole("button", { name: /^Steam/ }));
        const steam = await screen.findByRole("dialog", {
            name: "Import from Steam",
        });
        expect(steam).toHaveTextContent("isn’t switched on");
        expect(screen.queryByRole("textbox")).toBeNull();
        await user.click(
            screen.getByRole("button", { name: "Use a spreadsheet" })
        );
        expect(
            await screen.findByRole("dialog", { name: "Import a spreadsheet" })
        ).toBeInTheDocument();
    });
});
