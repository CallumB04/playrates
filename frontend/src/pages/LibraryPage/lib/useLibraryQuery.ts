import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { GAME_SORTS, isBrowsable, type GameSort } from "@playrates/shared";
import { readList, writeList } from "../../../lib/listParam";

export interface LibraryQuery {
    page: number;
    search: string;
    platform: string;
    /** Machines within the platform family, any of them; none for all. */
    system: string[];
    /** Genres, any of them; none for all. */
    genre: string[];
    excludeLogged: boolean;
    sort: GameSort;
}

const DEFAULTS: LibraryQuery = {
    page: 1,
    search: "",
    platform: "",
    system: [],
    genre: [],
    excludeLogged: false,
    sort: "logged",
};

/** Nothing asked for yet, so the page shows what there is to browse. */
export const isBrowsing = (query: LibraryQuery): boolean =>
    query.page === 1 &&
    query.sort === DEFAULTS.sort &&
    !query.search &&
    !query.platform &&
    !query.excludeLogged &&
    query.system.length === 0 &&
    query.genre.length === 0;

const isSort = (value: string): value is GameSort =>
    (GAME_SORTS as readonly string[]).includes(value);

/**
 * The library's state lives in the URL, so a filtered page is linkable and the
 * back button walks the filters. Defaults are omitted to keep /library clean.
 */
export const useLibraryQuery = () => {
    const [params, setParams] = useSearchParams();

    const query = useMemo<LibraryQuery>(() => {
        const sort = params.get("sort") ?? "";
        const platform = params.get("platform") ?? DEFAULTS.platform;
        return {
            page: Math.max(1, Number(params.get("page")) || 1),
            search: params.get("q") ?? DEFAULTS.search,
            // An old link to Game Pass shows everything, not an empty page.
            platform: isBrowsable(platform) ? platform : DEFAULTS.platform,
            system: readList(params, "system"),
            genre: readList(params, "genre"),
            excludeLogged: params.get("hideLogged") === "1",
            sort: isSort(sort) ? sort : DEFAULTS.sort,
        };
    }, [params]);

    const setQuery = useCallback(
        (patch: Partial<LibraryQuery>, options?: { replace?: boolean }) => {
            // Any filter change resets to page 1, unless it was the pager.
            const next: LibraryQuery = {
                ...query,
                ...patch,
                page: patch.page ?? 1,
            };
            // A console belongs to its family, so another family drops it.
            if (patch.platform !== undefined && patch.system === undefined) {
                next.system = [];
            }

            const params = new URLSearchParams();
            if (next.page > 1) params.set("page", String(next.page));
            if (next.search) params.set("q", next.search);
            if (next.platform) params.set("platform", next.platform);
            writeList(params, "system", next.system);
            writeList(params, "genre", next.genre);
            if (next.excludeLogged) params.set("hideLogged", "1");
            if (next.sort !== DEFAULTS.sort) params.set("sort", next.sort);

            setParams(params, { replace: options?.replace ?? false });
        },
        [query, setParams]
    );

    /** Back to browsing. */
    const clear = useCallback(
        () => setParams(new URLSearchParams()),
        [setParams]
    );

    return { query, setQuery, clear };
};
