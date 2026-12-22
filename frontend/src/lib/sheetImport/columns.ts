import type {
    GameStatus,
    PlayedStatus,
    PlatformSystem,
} from "@playrates/shared";

/** What a column can be. */
export const FIELDS = [
    "title",
    "status",
    "rating",
    "hours",
    "platform",
    "started",
    "finished",
] as const;
export type Field = (typeof FIELDS)[number];
/** Each column's field, or null to leave it out. */
export type Mapping = (Field | null)[];

const key = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The headers each field is known by, as other sites and sheets name
 *  them. */
const HEADERS: Record<Field, string[]> = {
    title: ["title", "name", "game", "gamename", "gametitle", "games"],
    status: [
        "status",
        "state",
        "progress",
        "shelf",
        "list",
        "completionstatus",
        "playstatus",
    ],
    rating: ["rating", "score", "myrating", "yourrating", "stars", "rate"],
    hours: [
        "hours",
        "playtime",
        "timeplayed",
        "hoursplayed",
        "time",
        "playtimehours",
        "totaltime",
    ],
    platform: ["platform", "platforms", "console", "system", "device"],
    started: ["started", "start", "startdate", "datestarted", "startedon"],
    finished: [
        "finished",
        "finish",
        "finishdate",
        "datefinished",
        "completed",
        "datecompleted",
        "completedon",
        "beaten",
        "datebeaten",
        "enddate",
    ],
};

/** A first guess at each column, each field taken once at most. */
export const guessMapping = (headers: string[]): Mapping => {
    const taken = new Set<Field>();
    return headers.map((header) => {
        const k = key(header);
        const field = FIELDS.find(
            (f) => !taken.has(f) && HEADERS[f].includes(k)
        );
        if (!field) return null;
        taken.add(field);
        return field;
    });
};

/** Where a status word puts a game: a shelf, with how it ended for a
 *  played one, or nowhere. */
export const STATUS_CHOICES = [
    "played",
    "finished",
    "mastered",
    "shelved",
    "playing",
    "backlog",
    "wishlist",
    "skip",
] as const;
export type StatusChoice = (typeof STATUS_CHOICES)[number];

export const asStatus = (
    choice: StatusChoice
): { status: GameStatus; playedStatus: PlayedStatus | null } | null => {
    switch (choice) {
        case "finished":
        case "mastered":
        case "shelved":
            return { status: "played", playedStatus: choice };
        case "skip":
            return null;
        default:
            return { status: choice, playedStatus: null };
    }
};

const STATUS_WORDS: [StatusChoice, string[]][] = [
    [
        "mastered",
        [
            "mastered",
            "100",
            "100%",
            "platinum",
            "platinumed",
            "completionist",
            "allachievements",
        ],
    ],
    [
        "finished",
        [
            "finished",
            "beat",
            "beaten",
            "completed",
            "complete",
            "done",
            "cleared",
            "won",
        ],
    ],
    [
        "shelved",
        [
            "shelved",
            "dropped",
            "abandoned",
            "onhold",
            "paused",
            "quit",
            "gaveup",
            "retired",
        ],
    ],
    [
        "playing",
        [
            "playing",
            "inprogress",
            "current",
            "currentlyplaying",
            "started",
            "active",
            "nowplaying",
        ],
    ],
    [
        "backlog",
        [
            "backlog",
            "toplay",
            "unplayed",
            "notstarted",
            "owned",
            "planned",
            "planning",
            "plantoplay",
            "queued",
        ],
    ],
    [
        "wishlist",
        ["wishlist", "wishlisted", "want", "wanttoplay", "wanted", "wish"],
    ],
    ["played", ["played", "tried", "playedit"]],
];

/** A first guess at where a status word goes; played if it's unknown, as
 *  a game on a sheet was most likely played. */
export const guessStatus = (word: string): StatusChoice => {
    const k = key(word.replace("%", ""));
    const found = STATUS_WORDS.find(([, words]) =>
        words.some((w) => key(w) === k)
    );
    return found ? found[0] : "played";
};

/** Names sheets use for consoles, beyond their own names here. */
const SYSTEM_ALIASES: Record<string, string | string[]> = {
    ps5: "playstation5",
    ps4: "playstation4",
    ps3: "playstation3",
    ps2: "playstation2",
    ps1: "playstation1",
    psx: "playstation1",
    psone: "playstation1",
    vita: "ps-vita",
    psvita: "ps-vita",
    xsx: "xbox-series-x",
    xss: "xbox-series-x",
    xboxseries: "xbox-series-x",
    xboxseriesx: "xbox-series-x",
    xboxseriess: "xbox-series-x",
    xboxseriesxs: "xbox-series-x",
    xb1: "xbox-one",
    xone: "xbox-one",
    xbox360: "xbox360",
    x360: "xbox360",
    switch: "nintendo-switch",
    ns: "nintendo-switch",
    switch2: "nintendo-switch-2",
    "3ds": "nintendo-3ds",
    ds: "nintendo-ds",
    n64: "nintendo-64",
    gc: "gamecube",
    ngc: "gamecube",
    wiiu: "wii-u",
    gba: "game-boy-advance",
    gbc: "game-boy-color",
    gb: "game-boy",
    // Most PC games are on Steam; Other PC is there if it isn't.
    pc: ["steam", "other-pc"],
    windows: ["steam", "other-pc"],
    mac: "macos",
    iphone: "ios",
    ipad: "ios",
    quest: "meta-quest",
    megadrive: "genesis",
    gamepass: "pc-game-pass",
};

/** The console a sheet's word names, if there is one. */
export const guessSystem = (
    word: string,
    systems: PlatformSystem[]
): string | null => {
    const k = key(word);
    if (!k) return null;
    const own = systems.find(
        (s) => key(s.slug) === k || key(s.displayName) === k
    );
    if (own) return own.slug;
    const aliases = [SYSTEM_ALIASES[k] ?? []].flat();
    return aliases.find((a) => systems.some((s) => s.slug === a)) ?? null;
};

/** A column's distinct values, most common first, blanks left out. */
export const distinctValues = (rows: string[][], column: number): string[] => {
    const counts = new Map<string, number>();
    for (const row of rows) {
        const v = row[column]?.trim();
        if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([v]) => v);
};
