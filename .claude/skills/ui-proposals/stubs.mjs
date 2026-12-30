// What the API answers for the made-up member in capture.mjs: someone who has
// just joined. A path it returns undefined for is read from the live catalogue.
// A job can carry its own `profile`, `shelf`, `stats`, `progress` and `ids`.
export const profile = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "marlowe",
  firstName: null,
  birthDate: null,
  bio: null,
  showSexualContent: false,
  adultConfirmedAt: null,
  emailPrefs: {},
  timezone: "Europe/London",
  hideOnline: false,
  hideFromSearch: false,
  profileVisibility: "friends",
  onboardedAt: null,
  usernameChosenAt: "2026-12-28T09:00:00.000Z",
  isAdmin: false,
  avatarUrl: null,
  accent: "indigo",
  background: null,
  about: {},
  facts: { joined: "2026-12-28T09:00:00.000Z", lastSeen: "2026-12-28" },
  aboutVisibility: {},
  online: true,
  level: 1,
  frame: null,
  nameFont: "default",
  nameColour: "default",
  pinnedLists: [],
  pinnedReviews: [],
  sectionOrder: ["pinned_reviews", "pinned_lists", "favourites", "wishlist"],
  createdAt: new Date().toISOString(),
};
const none = { data: [], meta: { page: 1, limit: 25, total: 0 } };
const week = {
  key: "w",
  kind: "week",
  start: "2026-12-28T00:00:00Z",
  end: "2027-01-04T00:00:00Z",
};
export const progress = (o = {}) => ({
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
  periods: { week, month: { ...week, kind: "month" } },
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
  referralCode: "marlowe",
  ...o,
});
export const stubs = (p, q, j) => {
  if (p === "/profiles/me") return { ...profile, ...j.profile };
  if (p === "/me/steam") return { available: true, connected: false };
  if (p === "/progress/rules")
    return [
      ["avatar", 20],
      ["bio", 10],
      ["play", 10],
      ["rate", 5],
      ["review_short", 15],
      ["favourites", 20],
      ["friend", 20],
    ].map(([source, xp]) => ({ source, xp, dailyCap: 150 }));
  if (p === "/me/shelf") {
    const s = j.shelf?.[q.get("status")] ?? [];
    return { data: s, meta: { page: 1, limit: 25, total: s.length } };
  }
  if (p.includes("leaderboard")) return [];
  if (p === "/me/progress/backgrounds")
    return { unlocked: false, credits: 0, tokens: 0, games: [] };
  if (p.startsWith("/me/progress") || p === "/progress")
    return progress(j.progress);
  if (/^\/profiles\/check-username/.test(p)) return { available: true };
  if (/\/wrapped\//.test(p))
    return { eligible: false, year: 2026, username: "marlowe" };
  if (p === "/events" || p === "/me/chest")
    return p === "/events" ? [] : { ready: false };
  if (p === "/events/current") return null;
  if (/^\/users\/.*\/stats/.test(p))
    return (
      j.stats ?? {
        total: 0,
        byStatus: {},
        byPlayedStatus: {},
        averageRating: null,
        hours: 0,
      }
    );
  if (p.startsWith("/me/notifications"))
    return { ...none, unread: 0, unreadCount: 0 };
  if (p.startsWith("/me/logs") || p.includes("log-ids") || p.includes("logged"))
    return j.ids ?? [];
  if (p.startsWith("/me/lists") || p.includes("leaderboard")) return [];
  if (p.startsWith("/me/")) return none;
};
