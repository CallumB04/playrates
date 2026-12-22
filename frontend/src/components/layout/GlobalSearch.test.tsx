import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router-dom";
import { server } from "../../test/msw/server";
import { buildGame, buildProfile, paginated } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import GlobalSearch from "./GlobalSearch";

const API = "http://localhost:3000/api/v1";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));

const Where = () => {
    const { pathname, search } = useLocation();
    return <p data-testid="where">{pathname + search}</p>;
};

const open = (games: ReturnType<typeof buildGame>[]) => {
    auth.user = buildProfile();
    server.use(
        http.get(`${API}/games/search`, () =>
            HttpResponse.json(paginated(games))
        ),
        http.get(`${API}/profiles`, () =>
            HttpResponse.json(
                paginated([buildProfile({ id: "p1", username: "hadesfan" })])
            )
        )
    );
    renderWithProviders(
        <Routes>
            <Route
                path="*"
                element={
                    <>
                        <GlobalSearch variant="overlay" />
                        <Where />
                    </>
                }
            />
        </Routes>
    );
    return screen.getByRole("combobox", { name: "Search games and people" });
};

describe("GlobalSearch", () => {
    it("is a combobox whose options are the games, the people and a library search", async () => {
        const box = open([
            buildGame({ id: 2, title: "Hades II", releaseDate: "2025-09-25" }),
            buildGame({ id: 1, title: "Hades", releaseDate: "2020-09-17" }),
        ]);
        await userEvent.type(box, "hades");
        await screen.findByRole("option", { name: /hadesfan/ });

        expect(box).toHaveAttribute("aria-expanded", "true");
        const list = screen.getByRole("listbox", { name: "Search results" });
        expect(box).toHaveAttribute("aria-controls", list.id);
        expect(
            screen.getByRole("group", { name: "Games" })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("group", { name: "People" })
        ).toBeInTheDocument();

        const options = screen.getAllByRole("option");
        // The exact title first, each with its year.
        expect(options[0]).toHaveTextContent("Hades2020");
        expect(options[1]).toHaveTextContent("Hades II2025");
        expect(options.at(-1)).toHaveTextContent(
            "See all games matching “hades”"
        );
        expect(box).toHaveAttribute("aria-activedescendant", options[0]!.id);
    });

    it("moves the highlight by arrows, keeping focus in the field, and opens it on Enter", async () => {
        const box = open([buildGame({ id: 7, title: "Celeste" })]);
        await userEvent.type(box, "celeste");
        await screen.findByRole("option", { name: /hadesfan/ });

        await userEvent.keyboard("{ArrowDown}");
        const person = screen.getByRole("option", { name: /hadesfan/ });
        expect(person).toHaveAttribute("aria-selected", "true");
        expect(box).toHaveFocus();
        await userEvent.keyboard("{Enter}");
        expect(screen.getByTestId("where")).toHaveTextContent("/user/hadesfan");
    });

    it("searches the library for what was typed when Enter beats the results", async () => {
        const box = open([buildGame({ id: 7, title: "Celeste" })]);
        await userEvent.type(box, "celeste");
        await screen.findByRole("option", { name: /Celeste/ });
        // Typed on, and Enter before the new search lands.
        fireEvent.change(box, { target: { value: "celeste 64" } });
        fireEvent.keyDown(box, { key: "Enter" });
        expect(screen.getByTestId("where")).toHaveTextContent(
            "/library?q=celeste%2064"
        );
    });

    it("ignores a pointer resting where the list lands, and follows one that moves", async () => {
        const box = open([
            buildGame({ id: 1, title: "Halo" }),
            buildGame({ id: 2, title: "Hades" }),
        ]);
        await userEvent.type(box, "ha");
        const hades = await screen.findByRole("option", { name: /Hades/ });
        fireEvent.mouseEnter(hades);
        expect(hades).toHaveAttribute("aria-selected", "false");
        fireEvent.pointerMove(hades);
        expect(hades).toHaveAttribute("aria-selected", "true");
    });
});
