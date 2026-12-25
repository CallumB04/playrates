import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useLibraryQuery } from "./useLibraryQuery";

const wrapper = (initial = "/library") => {
    const Wrapper = ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>
    );
    return Wrapper;
};

const renderQuery = (initial?: string) =>
    renderHook(() => ({ ...useLibraryQuery(), location: useLocation() }), {
        wrapper: wrapper(initial),
    });

describe("useLibraryQuery", () => {
    it("defaults to page one, most-logged, no filters", () => {
        const { result } = renderQuery();

        expect(result.current.query).toEqual({
            page: 1,
            search: "",
            platform: "",
            system: [],
            genre: [],
            excludeLogged: false,
            sort: "logged",
        });
    });

    it("reads every filter back out of the URL", () => {
        const { result } = renderQuery(
            "/library?page=3&q=lantern&platform=nintendo&system=snes&genre=indie&hideLogged=1&sort=title"
        );

        expect(result.current.query).toEqual({
            page: 3,
            search: "lantern",
            platform: "nintendo",
            system: ["snes"],
            genre: ["indie"],
            excludeLogged: true,
            sort: "title",
        });
    });

    it("shows everything for an old link to Game Pass", () => {
        const { result } = renderQuery("/library?platform=pc-game-pass");
        expect(result.current.query.platform).toBe("");
    });

    it("takes several consoles and genres, and reads one as before", () => {
        const { result } = renderQuery(
            "/library?platform=nintendo&system=nintendo-ds,nintendo-3ds&genre=rpg"
        );
        expect(result.current.query.system).toEqual([
            "nintendo-ds",
            "nintendo-3ds",
        ]);
        expect(result.current.query.genre).toEqual(["rpg"]);

        act(() => result.current.setQuery({ genre: ["rpg", "puzzle"] }));
        expect(result.current.location.search).toBe(
            "?platform=nintendo&system=nintendo-ds%2Cnintendo-3ds&genre=rpg%2Cpuzzle"
        );
    });

    it("keeps the console when only the console changes", () => {
        const { result } = renderQuery("/library?platform=nintendo");

        act(() => result.current.setQuery({ system: ["snes"] }));

        expect(result.current.location.search).toBe(
            "?platform=nintendo&system=snes"
        );
    });

    it("drops the console when the family changes", () => {
        const { result } = renderQuery(
            "/library?platform=nintendo&system=snes"
        );

        act(() => result.current.setQuery({ platform: "sega" }));

        expect(result.current.query).toMatchObject({
            platform: "sega",
            system: [],
        });
    });

    it("omits defaults, so a plain /library stays clean", () => {
        const { result } = renderQuery("/library?q=lantern");

        act(() => result.current.setQuery({ search: "" }));

        expect(result.current.location.search).toBe("");
    });

    it("resets to page one when a filter changes", () => {
        const { result } = renderQuery("/library?page=7");

        act(() => result.current.setQuery({ platform: "steam" }));

        expect(result.current.query.page).toBe(1);
        expect(result.current.query.platform).toBe("steam");
    });

    it("keeps the page when the pager is the one moving it", () => {
        const { result } = renderQuery("/library?q=lantern");

        act(() => result.current.setQuery({ page: 4 }));

        expect(result.current.query).toMatchObject({
            page: 4,
            search: "lantern",
        });
    });

    it("falls back to the default sort rather than trusting the URL", () => {
        const { result } = renderQuery("/library?sort=vibes");
        expect(result.current.query.sort).toBe("logged");
    });

    /* Sorts that have gone ("popular", "metacritic") may still be in old
       links, so they fall back rather than 422ing on the request. */
    it("falls back when an old sort is in the URL", () => {
        expect(
            renderQuery("/library?sort=popular").result.current.query.sort
        ).toBe("logged");
        expect(
            renderQuery("/library?sort=metacritic").result.current.query.sort
        ).toBe("logged");
    });

    it("treats a nonsense page as page one", () => {
        expect(renderQuery("/library?page=0").result.current.query.page).toBe(
            1
        );
        expect(renderQuery("/library?page=-3").result.current.query.page).toBe(
            1
        );
        expect(renderQuery("/library?page=abc").result.current.query.page).toBe(
            1
        );
    });

    it("round-trips a full filter set through the URL", () => {
        const { result } = renderQuery();

        act(() =>
            result.current.setQuery({
                search: "lantern",
                platform: "steam",
                genre: ["indie"],
                excludeLogged: true,
                sort: "released",
            })
        );

        expect(result.current.query).toEqual({
            page: 1,
            search: "lantern",
            platform: "steam",
            system: [],
            genre: ["indie"],
            excludeLogged: true,
            sort: "released",
        });
    });
});
