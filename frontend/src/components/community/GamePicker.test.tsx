import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { buildGame, paginated } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import GamePicker, { type PickedGame } from "./GamePicker";

const API = "http://localhost:3000/api/v1";

const Harness = ({
    onChange,
}: {
    onChange: (g: PickedGame | null) => void;
}) => {
    const [value, setValue] = useState<PickedGame | null>(null);
    return (
        <GamePicker
            aria-label="Game"
            value={value}
            onChange={(next) => {
                setValue(next);
                onChange(next);
            }}
        />
    );
};

describe("GamePicker", () => {
    it("searches as you type and takes the game you pick", async () => {
        const searched = vi.fn();
        server.use(
            http.get(`${API}/games/search`, ({ request }) => {
                searched(new URL(request.url).searchParams.get("q"));
                return HttpResponse.json(
                    paginated([
                        buildGame({
                            id: 7,
                            title: "Portal 2",
                            releaseDate: "2011-04-19",
                        }),
                    ])
                );
            })
        );
        const onChange = vi.fn();
        renderWithProviders(<Harness onChange={onChange} />);

        await userEvent.type(screen.getByRole("combobox"), "port");
        await userEvent.click(
            await screen.findByRole("option", { name: /Portal 2/ })
        );

        expect(searched).toHaveBeenCalledWith("port");
        expect(onChange).toHaveBeenCalledWith(
            expect.objectContaining({ id: 7, title: "Portal 2" })
        );
        expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
        expect(screen.getByText("Portal 2")).toBeInTheDocument();
    });

    it("picks the highlighted game with the keyboard", async () => {
        server.use(
            http.get(`${API}/games/search`, () =>
                HttpResponse.json(
                    paginated([
                        buildGame({ id: 1, title: "Hades" }),
                        buildGame({ id: 2, title: "Hades II" }),
                    ])
                )
            )
        );
        const onChange = vi.fn();
        renderWithProviders(<Harness onChange={onChange} />);

        await userEvent.type(screen.getByRole("combobox"), "hades");
        await screen.findByRole("option", { name: /Hades II/ });
        await userEvent.keyboard("{ArrowDown}{Enter}");

        expect(onChange).toHaveBeenCalledWith(
            expect.objectContaining({ id: 2 })
        );
    });

    it("puts an exact title first, so Enter takes what was typed", async () => {
        server.use(
            http.get(`${API}/games/search`, () =>
                HttpResponse.json(
                    paginated([
                        buildGame({
                            id: 2,
                            title: "Hades II",
                            releaseDate: "2025-09-25",
                        }),
                        buildGame({
                            id: 1,
                            title: "Hades",
                            releaseDate: "2020-09-17",
                        }),
                    ])
                )
            )
        );
        const onChange = vi.fn();
        renderWithProviders(<Harness onChange={onChange} />);

        await userEvent.type(screen.getByRole("combobox"), "hades");
        const options = await screen.findAllByRole("option");
        expect(options[0]).toHaveTextContent("Hades2020");
        expect(options[1]).toHaveTextContent("Hades II2025");
        await userEvent.keyboard("{Enter}");

        expect(onChange).toHaveBeenCalledWith(
            expect.objectContaining({ id: 1 })
        );
    });

    it("goes back to the first option when the results change, and ignores a resting pointer", async () => {
        server.use(
            http.get(`${API}/games/search`, ({ request }) => {
                const q = new URL(request.url).searchParams.get("q");
                return HttpResponse.json(
                    paginated(
                        q === "ha"
                            ? [
                                  buildGame({ id: 1, title: "Halo" }),
                                  buildGame({ id: 2, title: "Hades" }),
                              ]
                            : [
                                  buildGame({ id: 3, title: "Half-Life" }),
                                  buildGame({ id: 4, title: "Half-Life 2" }),
                              ]
                    )
                );
            })
        );
        const onChange = vi.fn();
        renderWithProviders(<Harness onChange={onChange} />);
        const box = screen.getByRole("combobox");

        await userEvent.type(box, "ha");
        await screen.findByRole("option", { name: /Hades/ });
        await userEvent.keyboard("{ArrowDown}");
        expect(screen.getByRole("option", { name: /Hades/ })).toHaveAttribute(
            "aria-selected",
            "true"
        );

        await userEvent.type(box, "lf");
        await screen.findByRole("option", { name: /Half-Life 2/ });
        const fresh = screen
            .getAllByRole("option")
            .find((o) => !o.textContent!.includes("Half-Life 2"))!;
        expect(fresh).toHaveTextContent("Half-Life");
        expect(fresh).toHaveAttribute("aria-selected", "true");

        // A list landing under the pointer is no reason to move.
        fireEvent.mouseEnter(
            screen.getByRole("option", { name: /Half-Life 2/ })
        );
        expect(fresh).toHaveAttribute("aria-selected", "true");
        fireEvent.pointerMove(
            screen.getByRole("option", { name: /Half-Life 2/ })
        );
        expect(
            screen.getByRole("option", { name: /Half-Life 2/ })
        ).toHaveAttribute("aria-selected", "true");
    });

    it("goes back to searching when the choice is cleared", async () => {
        server.use(
            http.get(`${API}/games/search`, () =>
                HttpResponse.json(
                    paginated([buildGame({ id: 3, title: "Celeste" })])
                )
            )
        );
        const onChange = vi.fn();
        renderWithProviders(<Harness onChange={onChange} />);

        await userEvent.type(screen.getByRole("combobox"), "cel");
        await userEvent.click(
            await screen.findByRole("option", { name: /Celeste/ })
        );
        await userEvent.click(
            screen.getByRole("button", { name: "Change game" })
        );

        expect(onChange).toHaveBeenLastCalledWith(null);
        await waitFor(() =>
            expect(screen.getByRole("combobox")).toBeInTheDocument()
        );
    });

    /* Going to IGDB is slow, and can write games, so it's only for a search
       the catalogue is short on, once the typing stops. */
    it("shows the catalogue's own games, and asks further afield only when it says it's short", async () => {
        const asked: string[] = [];
        server.use(
            http.get(`${API}/games/search`, ({ request }) => {
                const params = new URL(request.url).searchParams;
                const quick = params.get("remote") === "false";
                asked.push(`${params.get("q")} ${quick ? "ours" : "IGDB"}`);
                const thin = params.get("q") === "obscure";
                const page = paginated([
                    buildGame({ id: 1, title: "Obscure" }),
                    ...(quick ? [] : [buildGame({ id: 2, title: "Penumbra" })]),
                ]);
                return HttpResponse.json(
                    quick && thin
                        ? { ...page, meta: { ...page.meta, thin } }
                        : page
                );
            })
        );
        renderWithProviders(<Harness onChange={vi.fn()} />);
        const box = screen.getByRole("combobox");

        await userEvent.type(box, "hades");
        await waitFor(() => expect(asked).toEqual(["hades ours"]));
        await userEvent.clear(box);
        await userEvent.type(box, "obscure");
        await waitFor(() =>
            expect(asked).toEqual(["hades ours", "obscure ours"])
        );
        expect(
            await screen.findByRole("option", { name: /Obscure/ })
        ).toBeInTheDocument();

        await screen.findByRole("option", { name: /Penumbra/ });
        expect(asked).toEqual(["hades ours", "obscure ours", "obscure IGDB"]);
    });

    /* Adding to a list: the games you've logged are the likeliest picks, so
       they come first, and say so. */
    it("puts the games it marks first, with their mark", async () => {
        server.use(
            http.get(`${API}/games/search`, () =>
                HttpResponse.json(
                    paginated([
                        buildGame({ id: 1, title: "Portal" }),
                        buildGame({ id: 2, title: "Portal 2" }),
                        buildGame({ id: 3, title: "Portal Knights" }),
                    ])
                )
            )
        );
        renderWithProviders(
            <GamePicker
                aria-label="Game"
                value={null}
                onChange={vi.fn()}
                markFor={(id) => (id === 3 ? <span>Played</span> : null)}
            />
        );

        await userEvent.type(screen.getByRole("combobox"), "portal");

        const options = await screen.findAllByRole("option");
        // The exact title still leads; the marked ones come next.
        expect(options.map((o) => o.textContent)).toEqual([
            expect.stringMatching(/^Portal\d/),
            expect.stringContaining("Portal KnightsPlayed"),
            expect.stringContaining("Portal 2"),
        ]);
    });

    it("spends Escape on its open list, and leaves it to the popup once shut", async () => {
        server.use(
            http.get(`${API}/games/search`, () =>
                HttpResponse.json(paginated([buildGame({ title: "Hades" })]))
            )
        );
        const reached = vi.fn();
        const onKey = (event: KeyboardEvent) =>
            event.key === "Escape" && reached(event.defaultPrevented);
        document.addEventListener("keydown", onKey);
        renderWithProviders(<Harness onChange={vi.fn()} />);

        await userEvent.type(screen.getByRole("combobox"), "hades");
        await screen.findByRole("option", { name: /Hades/ });
        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("option")).not.toBeInTheDocument();
        await userEvent.keyboard("{Escape}");
        document.removeEventListener("keydown", onKey);

        expect(reached.mock.calls).toEqual([[true], [false]]);
    });
});
