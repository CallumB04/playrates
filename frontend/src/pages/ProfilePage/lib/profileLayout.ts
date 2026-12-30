import type { ProfileSection } from "@playrates/shared";

/** What has no fixed place under a profile's games. */
export type Movable =
    Exclude<ProfileSection, "favourites"> | "pin_prompts" | "gaming_25";

/** How tall a part stands in each column of a wide screen, in pixels: near
 *  enough to tell which column has room for it. */
interface Heights {
    main: number;
    side: number;
}

const MAIN = 748;
const SIDE = 340;
/** Between one part and the next. */
const GAP = 56;
const HEADING = 46;

const covers = (width: number, perRow: number, rows: number, gap: number) =>
    rows * ((width - (perRow - 1) * gap) / perRow) * (4 / 3) + (rows - 1) * gap;

/** As CoverRow lays them out: one or two named, any more as covers. */
export const gamesHeights = (count: number): Heights => {
    if (count <= 2)
        return {
            main: HEADING + (count === 1 ? 275 : 211),
            side: HEADING + (count === 1 ? 181 : 332),
        };
    const main = covers(MAIN, count, 1, 16);
    const side = {
        3: covers(SIDE, 3, 1, 10),
        4: covers(SIDE, 2, 2, 10),
        5: covers(SIDE, 2, 1, 10) + covers(SIDE, 3, 1, 10) + 10,
    }[count];
    return {
        main: HEADING + main,
        side: HEADING + (side ?? covers(SIDE, 3, 2, 10)),
    };
};

export const reviewsHeights = (count: number): Heights => ({
    main: HEADING + count * 184 + (count - 1) * 32,
    side: HEADING + count * 230 + (count - 1) * 32,
});

export const listsHeights = (count: number): Heights => {
    // Half the column each, an odd one out across it.
    const rows = Math.floor(count / 2) * 262 + (count % 2) * 390;
    return {
        main: HEADING + rows + (Math.ceil(count / 2) - 1) * 16,
        side: HEADING + count * 254 + (count - 1) * 16,
    };
};

/** Two to a row, or one over the other in the narrow column. */
export const promptHeights = (pins: number): Heights => ({
    main: pins > 0 ? 64 : 0,
    side: pins * 64 + Math.max(0, pins - 1) * 12,
});
/** Never in the narrow column, where its covers would be stamps. */
export const GAMING_25_HEIGHTS: Heights = { main: 297, side: Infinity };
/** Its owner's way to start one, in the same place. */
export const GAMING_25_PROMPT_HEIGHTS: Heights = { main: 112, side: Infinity };
/** Level with the covers beside it, so a heading down, and the gap under
 *  it. */
export const WRAPPED_HEIGHT = HEADING + 148 + GAP;

/** The About card: its bio by the line, its ledger, its links. */
export const aboutHeight = ({
    bio,
    lines,
    links,
}: {
    bio: string;
    lines: number;
    links: number;
}): number => {
    const parts = [
        bio ? Math.ceil(bio.length / 40) * 26 : 0,
        lines * 32,
        Math.ceil(links / 2) * 40,
    ].filter((height) => height > 0);
    return parts.length === 0
        ? 0
        : HEADING +
              parts.reduce((sum, height) => sum + height, 0) +
              (parts.length - 1) * 16;
};

/** One part that can go in either column, and how tall it'd be. */
export interface Part {
    key: Movable;
    heights: Heights;
    /** It fills the whole width as well as a column, so it can close the
     *  page under both. */
    spans: boolean;
}

interface Columns {
    main: Movable[];
    side: Movable[];
    /** The width of the page, after both. */
    under: Movable[];
}

const PLACES = ["main", "side", "under"] as const;

/** How uneven two columns can be before a part is better off under them. */
const NEAR_ENOUGH = 60;

/**
 * Which column each part goes in, so the two end as near level as they can
 * whatever a member has: a long About beside two short sections, or a short
 * one with a wishlist under it. One that would leave the other column bare
 * beside it goes under them both. The parts keep their order in each.
 */
export const balance = (
    parts: Part[],
    /** What's already in each: the games, and the About. */
    start: Heights
): Columns => {
    let best: Columns = {
        main: parts.map((part) => part.key),
        side: [],
        under: [],
    };
    let least = Infinity;
    for (let n = 0; n < PLACES.length ** parts.length; n++) {
        const placed = parts.map(
            (_, i) =>
                PLACES[Math.floor(n / PLACES.length ** i) % PLACES.length]!
        );
        if (parts.some((part, i) => placed[i] === "under" && !part.spans))
            continue;
        const total = (column: keyof Heights) =>
            parts.reduce(
                (sum, part, i) =>
                    placed[i] === column
                        ? sum + (sum > 0 ? GAP : 0) + part.heights[column]
                        : sum,
                start[column]
            );
        const main = total("main");
        const side = total("side");
        // Nothing beside a narrow column is the hole this is here to avoid.
        if (main === 0) continue;
        const inPlace = (place: (typeof PLACES)[number]) =>
            parts.flatMap((part, i) => (placed[i] === place ? part.key : []));
        const under = inPlace("under");
        // The wide column a little the longer reads better than the narrow.
        const uneven =
            (main >= side ? main - side : (side - main) * 1.25) +
            under.length * NEAR_ENOUGH;
        if (uneven < least) {
            least = uneven;
            best = { main: inPlace("main"), side: inPlace("side"), under };
        }
    }
    return best;
};

export interface ProfilePlan extends Columns {
    /** The games run the width of the page, over both columns. */
    wideGames: boolean;
    hasSide: boolean;
}

/** Five or six covers fill a whole row; fewer would stand too tall in it. */
const WIDE_FROM = 5;

/** Between two rows of games, which go together. */
const ROWS_GAP = 32;
const rowsHeight = (rows: number[]): number =>
    rows.reduce(
        (sum, count, i) =>
            sum + (i > 0 ? ROWS_GAP : 0) + gamesHeights(count).main,
        0
    );

/** Where everything on a profile goes, from what there is of it. */
export const planProfile = ({
    games,
    side,
    parts,
    twoColumns,
    besideGames = false,
}: {
    /** How many in each row at the top. */
    games: number[];
    /** How tall the About is, with the Wrapped card if there's one. */
    side: number;
    parts: Part[];
    twoColumns: boolean;
    /** The narrow column starts with something that belongs next to the
     *  games, so they never run over it. */
    besideGames?: boolean;
}): ProfilePlan => {
    const keys = parts.map((part) => part.key);
    if (!twoColumns)
        return {
            main: keys,
            side: [],
            under: [],
            wideGames: false,
            hasSide: side > 0,
        };
    // With only an About to go under it, a wide row leaves half a page bare.
    const wideGames =
        Math.max(0, ...games) >= WIDE_FROM && parts.length > 0 && !besideGames;
    const columns = balance(parts, {
        main: wideGames ? 0 : rowsHeight(games),
        side,
    });
    return {
        ...columns,
        wideGames,
        hasSide: side > 0 || columns.side.length > 0,
    };
};
