import { http, HttpResponse } from "msw";
import {
    DEFAULT_ABOUT_VISIBILITY,
    resolveEmailPrefs,
    rollupLogs,
    type FriendEdge,
    type GameLog,
    type Game,
    type LogBundle,
    type MyProfile,
    type Paginated,
    type Progress,
    type ReviewWithAuthor,
    type ShelfEntry,
} from "@playrates/shared";
import type { GameLogWithGame } from "../../api";
import { buildWrapped } from "../wrapped";

const API = "http://localhost:3000/api/v1";

/** Wraps rows in the envelope every list endpoint returns. */
export const paginated = <T>(data: T[]): Paginated<T> => ({
    data,
    meta: { page: 1, limit: 25, total: data.length },
});

/** The signed-in shape, since the handlers stand in for /profiles/me. A
 *  public profile is this minus the settings. */
export const buildProfile = (
    overrides: Partial<MyProfile> = {}
): MyProfile => ({
    id: "11111111-1111-1111-1111-111111111111",
    username: "devuser",
    firstName: null,
    birthDate: null,
    bio: "Local development account.",
    showSexualContent: false,
    adultConfirmedAt: null,
    emailPrefs: resolveEmailPrefs({}),
    timezone: "UTC",
    hideOnline: false,
    hideFromSearch: false,
    profileVisibility: "everyone",
    onboardedAt: "2026-01-01T00:00:00.000Z",
    usernameChosenAt: "2026-01-01T00:00:00.000Z",
    isAdmin: false,
    avatarUrl: null,
    accent: "indigo",
    background: null,
    about: {},
    facts: { joined: "2026-01-01T00:00:00.000Z", lastSeen: "2026-11-05" },
    aboutVisibility: { ...DEFAULT_ABOUT_VISIBILITY },
    online: true,
    level: 1,
    frame: null,
    nameFont: "default",
    nameColour: "default",
    pinnedLists: [],
    pinnedReviews: [],
    sectionOrder: ["pinned_reviews", "pinned_lists", "favourites", "wishlist"],
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
});

export const buildGame = (overrides: Partial<Game> = {}): Game => ({
    id: 1,
    igdbId: 1942,
    slug: "the-witcher-3-wild-hunt",
    title: "The Witcher 3: Wild Hunt",
    description: "An open world RPG.",
    coverUrl: "https://example.test/witcher.jpg",
    artworkUrl: null,
    releaseDate: "2015-05-18",
    platforms: ["steam"],
    systems: ["steam"],
    hasSexualContent: false,
    logCount: 0,
    avgRating: null,
    ratingCount: 0,
    isTrending: true,
    genres: ["adventure", "role-playing-rpg"],
    developers: ["CD PROJEKT RED"],
    publishers: ["CD PROJEKT RED"],
    website: "https://thewitcher.com",
    esrbRating: "Mature",
    criticScore: 92,
    altCovers: [],
    ...overrides,
});

export const buildGameLog = (
    overrides: Partial<GameLogWithGame> = {}
): GameLogWithGame => ({
    id: 10,
    gameId: 1,
    status: "played",
    playedStatus: "finished",
    rating: 9.25,
    hoursPlayed: 60,
    hoursToBeat: null,
    startDate: null,
    finishDate: null,
    platform: "steam",
    system: "steam",
    achievementsTotal: null,
    achievementsCompleted: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    game: {
        id: 1,
        title: "The Witcher 3: Wild Hunt",
        slug: "the-witcher-3-wild-hunt",
        coverUrl: "https://example.test/witcher.jpg",
        artworkUrl: null,
        releaseDate: "2015-05-18",
        platforms: ["steam"],
        avgRating: 9.1,
        criticScore: 92,
    },
    ...overrides,
});

const withoutGame = (log: GameLogWithGame): GameLog => {
    const plain: Partial<GameLogWithGame> = { ...log };
    delete plain.game;
    return plain as GameLog;
};

/** A game on a shelf, one tile, with these logs (one by default). */
export const buildShelfEntry = (
    logs: GameLogWithGame[] = [buildGameLog()]
): ShelfEntry => {
    const plain = logs.map(withoutGame);
    return {
        gameId: logs[0]!.gameId,
        game: logs[0]!.game,
        logs: plain,
        rollup: rollupLogs(plain)!,
    };
};

/** Everything one person logged of a game, each log with no review. */
export const buildLogBundle = (
    logs: GameLogWithGame[] = [buildGameLog()]
): LogBundle => {
    const plain = logs.map((log) => ({ ...withoutGame(log), review: null }));
    return {
        gameId: logs[0]?.gameId ?? 1,
        logs: plain,
        rollup: rollupLogs(plain),
    };
};

export const buildReview = (
    overrides: Partial<ReviewWithAuthor> = {}
): ReviewWithAuthor => ({
    id: 1,
    gameId: 1,
    logId: 10,
    body: "Still the benchmark for open world side quests.",
    isPublic: true,
    containsSpoilers: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    author: {
        id: "11111111-1111-1111-1111-111111111111",
        username: "devuser",
        avatarUrl: null,
        accent: "indigo",
        online: true,
    },
    rating: 9.5,
    hoursPlayed: 41,
    voteCount: 3,
    votedByViewer: false,
    myReaction: null,
    reactions: [],
    status: "played",
    playedStatus: "finished",
    platform: "steam",
    system: "steam",
    game: {
        id: 1,
        title: "The Witcher 3: Wild Hunt",
        coverUrl: "https://example.test/witcher.jpg",
    },
    ...overrides,
});

export const buildFriendEdge = (
    overrides: Partial<FriendEdge> = {}
): FriendEdge => ({
    status: "friend",
    user: {
        id: "22222222-2222-2222-2222-222222222222",
        username: "frienduser",
        avatarUrl: null,
        accent: "rose",
        bio: "",
        online: false,
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
});

/** A fresh member's progress. */
export const buildProgress = (overrides: Partial<Progress> = {}): Progress => ({
    xp: 0,
    level: { level: 1, xp: 0, floor: 0, next: 100, progress: 0 },
    tokens: 0,
    frame: null,
    streak: {
        weeks: 0,
        best: 0,
        thisWeek: false,
        freeShield: true,
        spareShields: 0,
        history: [],
    },
    quests: { week: [], month: [], swapsLeft: 1 },
    periods: {
        week: { key: "w2026-44", kind: "week", start: "", end: "" },
        month: { key: "m2026-10", kind: "month", start: "", end: "" },
    },
    look: {
        frameChoice: null,
        cardTheme: "default",
        nameFont: "default",
        nameColour: "default",
        frames: [],
        themes: ["default"],
        fonts: ["default"],
        colours: ["default"],
        reactions: ["upvote", "fire", "love", "lol", "gg"],
        showcaseSlots: 4,
        pinnedListSlots: 1,
        pinnedReviewSlots: 0,
    },
    setup: {
        steps: {
            picture: false,
            bio: false,
            log: false,
            rate: false,
            review: false,
            favourites: false,
            friend: false,
            post: false,
        },
        reward: { xp: 150, tokens: 30 },
    },
    unseen: { xp: [], badges: [], tokens: 0 },
    reveal: false,
    referralCode: "devuser",
    ...overrides,
});

/**
 * Default happy-path handlers. Individual tests override one route with
 * server.use(...) rather than redefining the whole set.
 */
export const handlers = [
    // A fresh member's progress, for anything that shows it in passing.
    http.post(`${API}/me/progress`, () => HttpResponse.json(buildProgress())),

    http.post(
        `${API}/me/welcome/events`,
        () => new HttpResponse(null, { status: 204 })
    ),

    // No Steam key, as on the local stack: the import offers nothing.
    http.get(`${API}/me/steam`, () => HttpResponse.json({ available: false })),

    http.get(`${API}/stats`, () =>
        HttpResponse.json({ userCount: 2, gameCount: 6, logCount: 1 })
    ),

    http.get(`${API}/platforms`, () =>
        HttpResponse.json({
            data: [
                {
                    slug: "steam",
                    displayName: "Steam",
                    sortOrder: 10,
                },
            ],
        })
    ),

    http.get(`${API}/platforms/systems`, () =>
        HttpResponse.json({
            data: [
                {
                    slug: "steam",
                    displayName: "Steam",
                    platformSlug: "steam",
                    sortOrder: 10,
                },
            ],
        })
    ),

    // The XP the steps of the welcome promise, as the server has them.
    http.get(`${API}/progress/rules`, () =>
        HttpResponse.json([
            { source: "avatar", xp: 20, dailyCap: null },
            { source: "play", xp: 10, dailyCap: 150 },
            { source: "rate", xp: 5, dailyCap: 75 },
            { source: "review_short", xp: 15, dailyCap: 150 },
        ])
    ),

    http.get(`${API}/games`, () =>
        HttpResponse.json(
            paginated([
                buildGame(),
                buildGame({
                    id: 2,
                    title: "Portal 2",
                    isTrending: false,
                    releaseDate: "2011-04-18",
                }),
            ])
        )
    ),

    http.get(`${API}/games/:id`, ({ params }) =>
        HttpResponse.json(buildGame({ id: Number(params.id) }))
    ),

    http.get(`${API}/profiles/me`, () => HttpResponse.json(buildProfile())),

    http.get(`${API}/profiles/check-username`, ({ request }) => {
        const username = new URL(request.url).searchParams.get("username");
        return HttpResponse.json({ available: username !== "devuser" });
    }),

    // Too thin a year for a story, so Wrapped's cards stay out of the way of
    // every page test that runs while one is offered.
    http.get(`${API}/users/:username/wrapped/:year`, ({ params }) =>
        HttpResponse.json(
            buildWrapped({
                username: String(params.username),
                year: Number(params.year),
                eligible: false,
            })
        )
    ),

    http.get(`${API}/profiles/:username`, ({ params }) =>
        HttpResponse.json(buildProfile({ username: String(params.username) }))
    ),

    http.get(`${API}/me/shelf`, () =>
        HttpResponse.json(paginated([buildShelfEntry()]))
    ),

    http.get(`${API}/users/:username/shelf`, () =>
        HttpResponse.json(paginated([buildShelfEntry()]))
    ),

    http.get(`${API}/users/:username/reviews`, () =>
        HttpResponse.json(paginated([buildReview()]))
    ),

    http.get(`${API}/games/:id/reviews`, () =>
        HttpResponse.json(paginated([buildReview()]))
    ),

    // An empty community, so a page that shows threads renders without them.
    http.get(`${API}/community/threads`, () =>
        HttpResponse.json(paginated([]))
    ),
    http.get(`${API}/community/trending`, () => HttpResponse.json([])),
    http.get(`${API}/events`, () => HttpResponse.json([])),
    http.get(`${API}/events/current`, () => HttpResponse.json(null)),
    http.get(`${API}/events/:slug/leaderboard`, () =>
        HttpResponse.json({
            tiers: [],
            total: 0,
            decided: 0,
            categories: 0,
            you: null,
        })
    ),
    http.get(`${API}/games/:id/events`, () => HttpResponse.json([])),
    http.get(`${API}/community/games`, () => HttpResponse.json([])),
    http.get(`${API}/community/latest`, () => HttpResponse.json([])),
    http.get(`${API}/community/replies`, () =>
        HttpResponse.json(paginated([]))
    ),

    // Nothing waiting, so an admin view renders without asking for it.
    http.get(`${API}/admin/attention`, () =>
        HttpResponse.json({
            reports: 0,
            serverErrors: 0,
            clientErrors: 0,
            patchNotes: 0,
        })
    ),

    http.get(`${API}/me/friends`, () =>
        HttpResponse.json({ data: [buildFriendEdge()] })
    ),

    http.get(`${API}/users/:username/friends`, () =>
        HttpResponse.json({ data: [buildFriendEdge()] })
    ),
];

export { API as API_BASE };
