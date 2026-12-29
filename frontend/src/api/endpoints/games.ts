import type {
    Game,
    GameBackdrop,
    GameRelated,
    GameShelf,
    GameSort,
    GameStats,
    GameTimeToBeat,
    GameTimeToBeatAnswer,
    Genre,
    Paginated,
    Platform,
    PlatformSystem,
} from "@playrates/shared";
import { api } from "../client";

export interface GameListFilters {
    search?: string;
    platform?: string;
    /** Machines within the family; one or several, any of them. */
    system?: string | readonly string[];
    /** One genre or several, any of them. */
    genre?: string | readonly string[];
    trending?: boolean;
    excludeLogged?: boolean;
    forTeens?: boolean;
    sort?: GameSort;
    releasedAfter?: string;
    releasedBefore?: string;
    page?: number;
    limit?: number;
    /** Off where nothing shows a total: counting is most of the cost. */
    count?: boolean;
}

/** Drops empty values: an empty slug fails validation with a 422, which is
 *  what re-selecting "All platforms" would otherwise send. */
export const compactParams = <T extends object>(params: T): Partial<T> =>
    Object.fromEntries(
        Object.entries(params).filter(
            ([, value]) => value !== undefined && value !== null && value !== ""
        )
    ) as Partial<T>;

export const fetchGames = async (
    filters: GameListFilters = {},
    signal?: AbortSignal
): Promise<Paginated<Game>> => {
    const { data } = await api.get<Paginated<Game>>("/games", {
        params: compactParams(filters),
        signal,
    });
    return data;
};

/** The library's shelves to browse, only those with enough on them. */
export const fetchGameShelves = async (): Promise<GameShelf[]> => {
    const { data } = await api.get<{ data: GameShelf[] }>("/games/shelves");
    return data.data;
};

export const fetchGameById = async (id: number): Promise<Game> => {
    const { data } = await api.get<Game>(`/games/${id}`);
    return data;
};

export const fetchGameRelated = async (id: number): Promise<GameRelated> => {
    const { data } = await api.get<GameRelated>(`/games/${id}/related`);
    return data;
};

export const fetchGameStats = async (id: number): Promise<GameStats> => {
    const { data } = await api.get<GameStats>(`/games/${id}/stats`);
    return data;
};

/** One game's times, asking IGDB for them if it hasn't been lately. */
export const fetchGameTimeToBeat = async (
    id: number
): Promise<GameTimeToBeat | null> => {
    const { data } = await api.get<GameTimeToBeatAnswer>(
        `/games/${id}/time-to-beat`
    );
    return data.timeToBeat;
};

/** The pictures a profile can take from this game for its background. */
export const fetchGameBackdrops = async (
    id: number
): Promise<GameBackdrop[]> => {
    const { data } = await api.get<GameBackdrop[]>(`/games/${id}/backdrops`, {
        anonymous: true,
    });
    return data;
};

export const searchGames = async (
    q: string,
    limit = 25,
    {
        remote,
        signal,
    }: {
        /** False for the catalogue alone; otherwise IGDB is asked too when
         *  the catalogue comes up short. */
        remote?: boolean;
        signal?: AbortSignal;
    } = {}
): Promise<Paginated<Game>> => {
    const { data } = await api.get<Paginated<Game>>("/games/search", {
        params: { q, limit, remote },
        signal,
    });
    return data;
};

export const fetchPlatforms = async (): Promise<Platform[]> => {
    const { data } = await api.get<{ data: Platform[] }>("/platforms", {
        anonymous: true,
    });
    return data.data;
};

/** The machines within those families, for the log editor. */
export const fetchPlatformSystems = async (): Promise<PlatformSystem[]> => {
    const { data } = await api.get<{ data: PlatformSystem[] }>(
        "/platforms/systems",
        { anonymous: true }
    );
    return data.data;
};

/** A game carries genre slugs only, so display names come from here. */
export const fetchGenres = async (): Promise<Genre[]> => {
    const { data } = await api.get<{ data: Genre[] }>("/genres", {
        anonymous: true,
    });
    return data.data;
};

export interface SiteStats {
    userCount: number;
    gameCount: number;
    logCount: number;
}

/** Totals for the home page, counted server-side. */
export const fetchSiteStats = async (): Promise<SiteStats> => {
    const { data } = await api.get<SiteStats>("/stats", { anonymous: true });
    return data;
};
