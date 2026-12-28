import type { ReactionKey } from "./reactions.js";

/* ---------------------------------------------------------------- levels */

export const MAX_LEVEL = 100;

/** Total XP to reach a level: each one costs 50 more than the last, so the
 *  first few come in a session and the late ones take years. */
export const xpForLevel = (level: number): number => {
  const n = Math.max(0, Math.min(MAX_LEVEL, level) - 1);
  return 25 * n * n + 75 * n;
};

export interface LevelState {
  level: number;
  xp: number;
  /** XP at the start of this level and of the next; null at the cap. */
  floor: number;
  next: number | null;
  /** 0 to 1 through this level; 1 at the cap. */
  progress: number;
}

export const levelFor = (xp: number): LevelState => {
  const total = Math.max(0, Math.floor(xp));
  // The inverse of xpForLevel, then nudged for rounding at the edges.
  let level = Math.floor((-75 + Math.sqrt(5625 + 100 * total)) / 50) + 1;
  level = Math.max(1, Math.min(MAX_LEVEL, level));
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= total) level++;
  while (level > 1 && xpForLevel(level) > total) level--;
  const floor = xpForLevel(level);
  const next = level < MAX_LEVEL ? xpForLevel(level + 1) : null;
  return {
    level,
    xp: total,
    floor,
    next,
    progress: next === null ? 1 : (total - floor) / (next - floor),
  };
};

/** Tokens a level is worth on reaching it. */
export const levelTokens = (level: number): number =>
  level % 10 === 0 ? 30 : level % 5 === 0 ? 15 : 5;

/* ---------------------------------------------------------------- frames */

export const FRAMES = [
  { key: "bronze", label: "Bronze", level: 5 },
  { key: "silver", label: "Silver", level: 10 },
  { key: "gold", label: "Gold", level: 20 },
  { key: "emerald", label: "Emerald", level: 30 },
  { key: "sapphire", label: "Sapphire", level: 40 },
  { key: "holo", label: "Holographic", level: 50 },
  { key: "prismatic", label: "Prismatic", level: 75 },
  { key: "legendary", label: "Legendary", level: 100 },
  // Bought with tokens, at any level.
  { key: "neon", label: "Neon", item: "frame_neon" },
  { key: "pixel", label: "Pixel", item: "frame_pixel" },
  { key: "flame", label: "Flame", item: "frame_flame" },
  { key: "aurora", label: "Aurora", item: "frame_aurora" },
] as const satisfies readonly (
  | { key: string; label: string; level: number }
  | { key: string; label: string; item: string }
)[];

export type FrameKey = (typeof FRAMES)[number]["key"];
export const FRAME_KEYS = FRAMES.map((f) => f.key) as [FrameKey, ...FrameKey[]];

/** Stored when a member chooses to wear no frame at all; no frame stored
 *  means the best their level has earned. */
export const NO_FRAME = "none";

/** The best frame a level has earned, if any. */
export const levelFrame = (level: number): FrameKey | null => {
  let best: FrameKey | null = null;
  for (const f of FRAMES) {
    if ("level" in f && level >= f.level) best = f.key;
  }
  return best;
};

/** The frame a member wears, from what they stored. */
export const wornFrame = (
  stored: string | null,
  level: number,
): FrameKey | null =>
  stored === NO_FRAME
    ? null
    : ((stored as FrameKey | null) ?? levelFrame(level));

/* ------------------------------------------------------------ card themes */

export const CARD_THEMES = [
  { key: "default", label: "Default" },
  { key: "gold", label: "Gold", level: 20 },
  { key: "holo", label: "Holo", level: 50 },
  { key: "retro", label: "Retro", item: "theme_retro", badge: "collector" },
  { key: "night", label: "Night", item: "theme_night", badge: "streaker" },
  { key: "synthwave", label: "Synthwave", item: "theme_synthwave" },
] as const;

export type CardThemeKey = (typeof CARD_THEMES)[number]["key"];
export const CARD_THEME_KEYS = CARD_THEMES.map((t) => t.key) as [
  CardThemeKey,
  ...CardThemeKey[],
];

/* ------------------------------------------------------------ name styles */

/** Type for a member's name on their profile and the leaderboards. Each
 *  comes by level or from the shop, as frames do. */
export const NAME_FONTS = [
  { key: "default", label: "Default" },
  { key: "silkscreen", label: "Arcade", level: 8 },
  { key: "orbitron", label: "Orbitron", level: 15 },
  { key: "cinzel", label: "Quest", level: 25 },
  { key: "vt323", label: "Terminal", item: "font_terminal" },
  { key: "press_start", label: "Pixel", item: "font_pixel" },
  { key: "bungee", label: "Bungee", item: "font_bungee" },
  { key: "marker", label: "Marker", item: "font_marker" },
] as const satisfies readonly (
  | { key: string; label: string }
  | { key: string; label: string; level: number }
  | { key: string; label: string; item: string }
)[];

export type NameFontKey = (typeof NAME_FONTS)[number]["key"];
export const NAME_FONT_KEYS = NAME_FONTS.map((f) => f.key) as [
  NameFontKey,
  ...NameFontKey[],
];

export const NAME_COLOURS = [
  { key: "default", label: "Default" },
  { key: "sky", label: "Sky", level: 6 },
  { key: "gold", label: "Gold", level: 12 },
  { key: "aurora", label: "Aurora", level: 35 },
  { key: "ember", label: "Ember", item: "colour_ember" },
  { key: "mint", label: "Mint", item: "colour_mint" },
  { key: "rose", label: "Rose", item: "colour_rose" },
  { key: "sunset", label: "Sunset", item: "colour_sunset" },
  { key: "holo", label: "Holo", item: "colour_holo" },
] as const satisfies readonly (
  | { key: string; label: string }
  | { key: string; label: string; level: number }
  | { key: string; label: string; item: string }
)[];

export type NameColourKey = (typeof NAME_COLOURS)[number]["key"];
export const NAME_COLOUR_KEYS = NAME_COLOURS.map((c) => c.key) as [
  NameColourKey,
  ...NameColourKey[],
];

/** Whether a level or the items held open a font or colour. */
export const styleUnlocked = (
  def: { key: string; level?: number; item?: string },
  level: number,
  items: Record<string, number>,
): boolean =>
  def.level !== undefined
    ? level >= def.level
    : def.item !== undefined
      ? (items[def.item] ?? 0) > 0
      : true;

/* ----------------------------------------------------------------- badges */

/** 1 bronze, 2 silver, 3 gold, 4 platinum. */
export type Metal = 1 | 2 | 3 | 4;
export const METALS = ["bronze", "silver", "gold", "platinum"] as const;
/** Kept small beside what members do, so badges mark a milestone rather
 *  than carry the climb. */
export const METAL_XP: Record<Metal, number> = {
  1: 25,
  2: 50,
  3: 100,
  4: 200,
};
export const METAL_TOKENS: Record<Metal, number> = { 1: 0, 2: 5, 3: 15, 4: 30 };

export const BADGE_CATEGORIES = [
  "collection",
  "completion",
  "explorer",
  "critic",
  "community",
  "curation",
  "social",
  "dedication",
  "special",
] as const;
export type BadgeCategory = (typeof BADGE_CATEGORIES)[number];

/** Every count the badges are measured by, as player_metrics returns them,
 *  plus streakBest, which the service works out. */
export const METRICS = [
  /** Games played or playing: a wishlist or backlog counts for nothing. */
  "logged",
  /** Every game on any shelf, for getting started only. */
  "shelved",
  "rated",
  "hours",
  "finished",
  "mastered",
  "backlogSlain",
  "genres",
  "systems",
  "decades",
  "reviews",
  "reviewUpvotes",
  "posts",
  "postUpvotes",
  "lists",
  "listUpvotes",
  "gaming25",
  "gaming25Loves",
  "friends",
  "referrals",
  "streakBest",
  "quests",
  "founding",
  "binge",
  "perfectScore",
  "retiredVeteran",
] as const;
export type Metric = (typeof METRICS)[number];
export type Metrics = Record<Metric, number>;

export interface BadgeDef {
  key: string;
  name: string;
  /** What earns it, with {n} for the threshold and "(s)" on a word
   *  that is singular at 1. */
  description: string;
  category: BadgeCategory;
  /** A lucide icon name; the frontend holds the map. */
  icon: string;
  metric: Metric;
  /** In order; a badge of one tier has one, at its metal. */
  tiers: readonly { metal: Metal; at: number }[];
  /** Hidden from everyone, its owner included, until it's earned. */
  secret?: boolean;
  /** Worn for what it says, and pays no XP or tokens: nothing a member
   *  does earns it. */
  cosmetic?: boolean;
}

const four = (a: number, b: number, c: number, d: number) =>
  [
    { metal: 1, at: a },
    { metal: 2, at: b },
    { metal: 3, at: c },
    { metal: 4, at: d },
  ] as const;

export const BADGES = [
  {
    key: "collector",
    name: "Collector",
    description: "Log {n} games you’ve played",
    category: "collection",
    icon: "Library",
    metric: "logged",
    tiers: four(10, 50, 150, 500),
  },
  {
    key: "rater",
    name: "Rater",
    description: "Rate {n} games",
    category: "collection",
    icon: "Star",
    metric: "rated",
    tiers: four(10, 50, 200, 500),
  },
  {
    key: "marathoner",
    name: "Marathoner",
    description: "Log {n} hours played",
    category: "collection",
    icon: "Hourglass",
    metric: "hours",
    tiers: four(100, 500, 2000, 5000),
  },
  {
    key: "finisher",
    name: "Finisher",
    description: "Finish {n} games",
    category: "completion",
    icon: "Flag",
    metric: "finished",
    tiers: four(5, 25, 75, 200),
  },
  {
    key: "completionist",
    name: "Completionist",
    description: "Master {n} game(s)",
    category: "completion",
    icon: "Trophy",
    metric: "mastered",
    tiers: four(1, 10, 30, 100),
  },
  {
    key: "backlog_slayer",
    name: "Backlog Slayer",
    description: "Move {n} games from your backlog to played",
    category: "completion",
    icon: "Swords",
    metric: "backlogSlain",
    tiers: four(5, 20, 50, 150),
  },
  {
    key: "genre_explorer",
    name: "Genre Explorer",
    description: "Play games from {n} genres",
    category: "explorer",
    icon: "Compass",
    metric: "genres",
    tiers: four(5, 10, 15, 20),
  },
  {
    key: "platform_hopper",
    name: "Platform Hopper",
    description: "Play on {n} systems",
    category: "explorer",
    icon: "Gamepad2",
    metric: "systems",
    tiers: four(2, 4, 7, 10),
  },
  {
    key: "time_traveller",
    name: "Time Traveller",
    description: "Play games from {n} decades",
    category: "explorer",
    icon: "History",
    metric: "decades",
    tiers: four(2, 3, 4, 5),
  },
  {
    key: "critic",
    name: "Critic",
    description: "Write {n} review(s)",
    category: "critic",
    icon: "PenLine",
    metric: "reviews",
    tiers: four(1, 10, 50, 150),
  },
  {
    key: "respected",
    name: "Respected",
    description: "Get {n} reactions on your reviews",
    category: "critic",
    icon: "ThumbsUp",
    metric: "reviewUpvotes",
    tiers: four(10, 50, 250, 1000),
  },
  {
    key: "voice",
    name: "Regular",
    description: "Post {n} time(s) in the community",
    category: "community",
    icon: "MessagesSquare",
    metric: "posts",
    tiers: four(1, 10, 50, 200),
  },
  {
    key: "crowd_favourite",
    name: "Crowd Favourite",
    description: "Get {n} reactions in the community",
    category: "community",
    icon: "Flame",
    metric: "postUpvotes",
    tiers: four(10, 50, 250, 1000),
  },
  {
    key: "curator",
    name: "Curator",
    description: "Make {n} list(s) of 5 games or more",
    category: "curation",
    icon: "ListOrdered",
    metric: "lists",
    tiers: four(1, 3, 10, 25),
  },
  {
    key: "tastemaker",
    name: "Good Taste",
    description: "Get {n} loves on your lists",
    category: "curation",
    icon: "Sparkle",
    metric: "listUpvotes",
    tiers: four(5, 25, 100, 500),
  },
  {
    key: "gaming_25",
    name: "Gaming 25",
    description: "Pick a game for all 25 categories",
    category: "curation",
    icon: "Grid3x3",
    metric: "gaming25",
    tiers: [{ metal: 3, at: 1 }],
  },
  {
    key: "beloved",
    name: "Beloved",
    description: "Get {n} loves on your Gaming 25",
    category: "curation",
    icon: "Heart",
    metric: "gaming25Loves",
    tiers: four(5, 25, 100, 500),
  },
  {
    key: "social_butterfly",
    name: "Social Butterfly",
    description: "Make {n} friend(s)",
    category: "social",
    icon: "Users",
    metric: "friends",
    tiers: four(1, 5, 15, 50),
  },
  {
    key: "recruiter",
    name: "Recruiter",
    description: "Get {n} invited friend(s) going",
    category: "social",
    icon: "UserPlus",
    metric: "referrals",
    tiers: four(1, 3, 10, 25),
  },
  {
    key: "streaker",
    name: "Streaker",
    description: "Keep a {n} week streak",
    category: "dedication",
    icon: "Zap",
    metric: "streakBest",
    tiers: four(4, 12, 26, 52),
  },
  {
    key: "quest_hunter",
    name: "Taskmaster",
    description: "Complete {n} task(s)",
    category: "dedication",
    icon: "Target",
    metric: "quests",
    tiers: four(5, 25, 75, 200),
  },
  {
    key: "founding_member",
    name: "Founding Member",
    description: "One of the first 100 members",
    category: "special",
    icon: "Crown",
    metric: "founding",
    tiers: [{ metal: 4, at: 1 }],
    cosmetic: true,
  },
  {
    key: "binge",
    name: "Binge",
    description: "Log 10 games you’ve played in one day",
    category: "special",
    icon: "Popcorn",
    metric: "binge",
    tiers: [{ metal: 3, at: 10 }],
    secret: true,
  },
  {
    key: "perfect_score",
    name: "Perfect Score",
    description: "Rate a game 10 and review it the same day",
    category: "special",
    icon: "BadgeCheck",
    metric: "perfectScore",
    tiers: [{ metal: 3, at: 1 }],
    secret: true,
  },
  {
    key: "retired_veteran",
    name: "Retired Veteran",
    description: "Retire a game after 100 hours",
    category: "special",
    icon: "Armchair",
    metric: "retiredVeteran",
    tiers: [{ metal: 3, at: 1 }],
    secret: true,
  },
] as const satisfies readonly BadgeDef[];

export type BadgeKey = (typeof BADGES)[number]["key"];
export const BADGE_KEYS = BADGES.map((b) => b.key) as [BadgeKey, ...BadgeKey[]];

export const badgeDef = (key: string): BadgeDef | undefined =>
  (BADGES as readonly BadgeDef[]).find((b) => b.key === key);

export const METAL_NAMES: Record<Metal, string> = {
  1: "Bronze",
  2: "Silver",
  3: "Gold",
  4: "Platinum",
};

/** A badge's line for a metal, its threshold filled in. */
export const badgeText = (badge: BadgeDef, metal: Metal): string => {
  const tier = badge.tiers.find((t) => t.metal === metal) ?? badge.tiers[0];
  const n = tier?.at ?? 0;
  // "(s)" marks a word that's plural unless the threshold is 1.
  return badge.description
    .replace("{n}", n.toLocaleString("en-GB"))
    .replace(/\(s\)/g, n === 1 ? "" : "s");
};

export const badgeXp = (badge: BadgeDef, metal: Metal): number =>
  badge.cosmetic ? 0 : METAL_XP[metal];

export const badgeTokens = (badge: BadgeDef, metal: Metal): number =>
  badge.cosmetic ? 0 : METAL_TOKENS[metal];

/** The metals a count has reached. */
export const metalsReached = (badge: BadgeDef, value: number): Metal[] =>
  badge.tiers.filter((t) => value >= t.at).map((t) => t.metal);

/* ------------------------------------------------------------------ shop */

export const SHOP_KINDS = [
  "cosmetic",
  "name",
  "reaction",
  "slot",
  "helper",
] as const;
export type ShopKind = (typeof SHOP_KINDS)[number];

/** How a tab's items are grouped, under a subheading each. */
export const SHOP_GROUPS = [
  "frame",
  "theme",
  "font",
  "colour",
  "reaction",
  "slot",
  "shield",
] as const;
export type ShopGroup = (typeof SHOP_GROUPS)[number];

/** Each label is the item's own name; its group says what it is. */
export const SHOP_ITEMS = [
  { item: "frame_neon", kind: "cosmetic", group: "frame", label: "Neon" },
  { item: "frame_pixel", kind: "cosmetic", group: "frame", label: "Pixel" },
  { item: "frame_flame", kind: "cosmetic", group: "frame", label: "Flame" },
  { item: "frame_aurora", kind: "cosmetic", group: "frame", label: "Aurora" },
  { item: "theme_retro", kind: "cosmetic", group: "theme", label: "Retro" },
  { item: "theme_night", kind: "cosmetic", group: "theme", label: "Night" },
  {
    item: "theme_synthwave",
    kind: "cosmetic",
    group: "theme",
    label: "Synthwave",
  },
  { item: "font_terminal", kind: "name", group: "font", label: "Terminal" },
  { item: "font_pixel", kind: "name", group: "font", label: "Pixel" },
  { item: "font_bungee", kind: "name", group: "font", label: "Bungee" },
  { item: "font_marker", kind: "name", group: "font", label: "Marker" },
  { item: "colour_ember", kind: "name", group: "colour", label: "Ember" },
  { item: "colour_mint", kind: "name", group: "colour", label: "Mint" },
  { item: "colour_rose", kind: "name", group: "colour", label: "Rose" },
  { item: "colour_sunset", kind: "name", group: "colour", label: "Sunset" },
  { item: "colour_holo", kind: "name", group: "colour", label: "Holo" },
  { item: "react_goat", kind: "reaction", group: "reaction", label: "GOAT" },
  { item: "react_dead", kind: "reaction", group: "reaction", label: "Dead" },
  { item: "react_hype", kind: "reaction", group: "reaction", label: "Hype" },
  {
    item: "react_congrats",
    kind: "reaction",
    group: "reaction",
    label: "Congrats",
  },
  {
    item: "react_big_brain",
    kind: "reaction",
    group: "reaction",
    label: "Big brain",
  },
  { item: "react_sad", kind: "reaction", group: "reaction", label: "Sad" },
  {
    item: "slot_showcase",
    kind: "slot",
    group: "slot",
    label: "Badge showcase",
  },
  {
    item: "slot_pinned_list",
    kind: "slot",
    group: "slot",
    label: "Pinned lists",
  },
  {
    item: "slot_pinned_review",
    kind: "slot",
    group: "slot",
    label: "Pinned reviews",
  },
  {
    item: "streak_shield",
    kind: "helper",
    group: "shield",
    label: "Spare shield",
  },
] as const satisfies readonly {
  item: string;
  kind: ShopKind;
  group: ShopGroup;
  label: string;
}[];

export type ShopItemKey = (typeof SHOP_ITEMS)[number]["item"];
export const SHOP_ITEM_KEYS = SHOP_ITEMS.map((i) => i.item) as [
  ShopItemKey,
  ...ShopItemKey[],
];

export const BASE_SHOWCASE_SLOTS = 4;
export const BASE_PINNED_LISTS = 1;
export const BASE_PINNED_REVIEWS = 0;

/* ----------------------------------------------------------- backgrounds */

/** Profile backgrounds open at this level, with the first one free. */
export const BACKGROUND_LEVEL = 1;

/** A game's next picture costs a little more for each one already owned
 *  from that game, so a favourite can be collected without it being cheap. */
export const backgroundPrice = (ownedFromGame: number): number =>
  25 + 10 * ownedFromGame;

export interface OwnedBackgroundGame {
  gameId: number;
  title: string;
  coverUrl: string | null;
  urls: string[];
}

export interface Backgrounds {
  unlocked: boolean;
  /** Free pictures to spend: one comes with the unlock. */
  credits: number;
  tokens: number;
  games: OwnedBackgroundGame[];
}

/* ----------------------------------------------------------------- setup */

/** The Get started list, which went when the new onboarding came. A tab from
 *  before still asks for it. */
export const SETUP_STEPS = [
  "picture",
  "bio",
  "log",
  "rate",
  "review",
  "favourites",
  "friend",
  "post",
] as const;
export type SetupStepKey = (typeof SETUP_STEPS)[number];

/** What every tab is told: all done, which is when the old ones hide the
 *  list and stop promising its reward. */
export const SETUP_FINISHED: Progress["setup"] = {
  steps: Object.fromEntries(SETUP_STEPS.map((key) => [key, true])) as Record<
    SetupStepKey,
    boolean
  >,
  reward: { xp: 150, tokens: 30 },
};

/* ---------------------------------------------------------------- streak */

/** A week in the streak: more the longer it runs, up to a ceiling, so a
 *  long streak is worth keeping without outweighing the week's play. */
export const STREAK_XP = { base: 20, perWeek: 2, max: 50 } as const;

export const streakXp = (weeks: number): number =>
  Math.min(STREAK_XP.max, STREAK_XP.base + STREAK_XP.perWeek * weeks);

/* ------------------------------------------------------------- referrals */

/** What an invite pays, as the friend signs up: to whoever invited them,
 *  and a welcome to the friend. */
export const REFERRAL = {
  inviterXp: 300,
  inviterTokens: 50,
  welcomeXp: 100,
  welcomeTokens: 25,
} as const;

/* --------------------------------------------------------------- periods */

export interface Period {
  /** "w2026-44" or "m2026-10". */
  key: string;
  kind: "week" | "month";
  start: string;
  end: string;
}

/** The wall-clock offset of a zone at an instant, in minutes. */
const zoneOffset = (at: Date, timeZone: string): number => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - at.getTime()) / 60000);
};

/** Midnight of a local date in a zone, as an instant. */
const zonedMidnight = (y: number, m: number, d: number, timeZone: string) => {
  const guess = new Date(Date.UTC(y, m, d));
  const offset = zoneOffset(guess, timeZone);
  const at = new Date(guess.getTime() - offset * 60000);
  // Once more, for a midnight that falls the other side of a clock change.
  return new Date(guess.getTime() - zoneOffset(at, timeZone) * 60000);
};

const safeZone = (timeZone: string) => {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
};

/** This week (from Monday) and month, in the member's own time zone. */
export const periodsFor = (
  now: Date,
  timeZone: string,
): { week: Period; month: Period } => {
  const zone = safeZone(timeZone);
  const local = new Date(now.getTime() + zoneOffset(now, zone) * 60000);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const d = local.getUTCDate();
  const weekday = (local.getUTCDay() + 6) % 7;

  const monday = new Date(Date.UTC(y, m, d - weekday));
  const weekStart = zonedMidnight(
    monday.getUTCFullYear(),
    monday.getUTCMonth(),
    monday.getUTCDate(),
    zone,
  );
  const weekEnd = zonedMidnight(
    monday.getUTCFullYear(),
    monday.getUTCMonth(),
    monday.getUTCDate() + 7,
    zone,
  );
  // ISO week number, from the Thursday of this week.
  const thursday = new Date(Date.UTC(y, m, d - weekday + 3));
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const isoWeek = Math.ceil(
    ((thursday.getTime() - yearStart) / 86400000 + 1) / 7,
  );

  return {
    week: {
      key: `w${thursday.getUTCFullYear()}-${String(isoWeek).padStart(2, "0")}`,
      kind: "week",
      start: weekStart.toISOString(),
      end: weekEnd.toISOString(),
    },
    month: {
      key: `m${y}-${String(m + 1).padStart(2, "0")}`,
      kind: "month",
      start: zonedMidnight(y, m, 1, zone).toISOString(),
      end: zonedMidnight(y, m + 1, 1, zone).toISOString(),
    },
  };
};

/* ---------------------------------------------------------------- quests */

/** What a member has when their tasks are dealt, so none asks for something
 *  they can't do or wouldn't. */
export interface TaskFacts {
  /** Played games without a rating. */
  unrated: number;
  /** Ratings they've ever given. */
  rated: number;
  /** Games marked played that don't say how it went. */
  unsaid: number;
  playing: number;
  /** Mastered at least one. */
  mastered: boolean;
  /** Has a review, a post or a list for someone to react to. */
  shared: boolean;
  friends: number;
  /** Joined this month, or just before it. */
  newcomer: boolean;
}

/** Nobody in particular: every task that suits anyone. */
export const NO_FACTS: TaskFacts = {
  unrated: 0,
  rated: 0,
  unsaid: 0,
  playing: 0,
  mastered: false,
  shared: false,
  friends: 0,
  newcomer: false,
};

/** The sources a quest counts: the XP ledger's, and five the ledger has no
 *  row for (`log`, `ending`, `list_add`, `start` and `react`, see
 *  count_task_sources). Each
 *  match in the period is one step, whatever XP it carried. */
export interface QuestDef {
  key: string;
  label: string;
  period: "week" | "month";
  sources: readonly string[];
  target: number;
  xp: number;
  /** Takes a bit more doing. One of each three dealt is one of these. */
  harder?: true;
  /** Who it can be dealt to; anyone without it. */
  suits?: (facts: TaskFacts) => boolean;
  /** Who it should come up less often for. */
  rarely?: (facts: TaskFacts) => boolean;
}

/** From here a member has friends enough that "make a friend" is rare. */
const SEVERAL_FRIENDS = 5;

export const QUESTS = [
  {
    key: "w_log1",
    label: "Log a game or update a log",
    period: "week",
    sources: ["log"],
    target: 1,
    xp: 50,
  },
  {
    key: "w_rate1",
    label: "Rate a game",
    period: "week",
    sources: ["rate"],
    target: 1,
    xp: 45,
    suits: (f) => f.unrated > 0,
  },
  {
    key: "w_share1",
    label: "Post in the community or write a review",
    period: "week",
    sources: ["thread", "reply", "review_short", "review_long"],
    target: 1,
    xp: 50,
  },
  {
    key: "w_shelve1",
    label: "Add a game to your backlog or wishlist",
    period: "week",
    sources: ["shelve"],
    target: 1,
    xp: 30,
  },
  {
    key: "w_listed1",
    label: "Add a game to a list",
    period: "week",
    sources: ["list_add"],
    target: 1,
    xp: 45,
  },
  {
    key: "w_ending2",
    label: "Say how it went for 2 games you’ve played",
    period: "week",
    sources: ["ending"],
    target: 2,
    xp: 45,
    suits: (f) => f.unsaid >= 2,
  },
  {
    key: "w_start1",
    label: "Start a game",
    period: "week",
    sources: ["start"],
    target: 1,
    xp: 45,
  },
  {
    key: "w_react1",
    label: "React to someone’s post, review or list",
    period: "week",
    sources: ["react"],
    target: 1,
    xp: 30,
  },
  {
    key: "w_reply1",
    label: "Reply to someone in the community",
    period: "week",
    sources: ["reply"],
    target: 1,
    xp: 45,
  },
  {
    key: "w_log3",
    label: "Log or update 3 games",
    period: "week",
    sources: ["log"],
    target: 3,
    xp: 65,
    harder: true,
  },
  {
    key: "w_rates3",
    label: "Rate 3 games you’ve played",
    period: "week",
    sources: ["rate"],
    target: 3,
    xp: 65,
    harder: true,
    suits: (f) => f.unrated >= 3,
  },
  {
    key: "w_posts2",
    label: "Post twice in the community",
    period: "week",
    sources: ["thread", "reply"],
    target: 2,
    xp: 75,
    harder: true,
  },
  {
    key: "w_reviews2",
    label: "Write 2 reviews",
    period: "week",
    sources: ["review_short", "review_long"],
    target: 2,
    xp: 80,
    harder: true,
  },
  {
    key: "w_thread1",
    label: "Start a thread in the community",
    period: "week",
    sources: ["thread"],
    target: 1,
    xp: 70,
    harder: true,
  },
  {
    key: "w_listed3",
    label: "Add 3 games to your lists",
    period: "week",
    sources: ["list_add"],
    target: 3,
    xp: 60,
    harder: true,
  },
  {
    key: "w_reacts3",
    label: "React to 3 posts, reviews or lists",
    period: "week",
    sources: ["react"],
    target: 3,
    xp: 55,
    harder: true,
  },
  {
    key: "w_finish1",
    label: "Finish a game",
    period: "week",
    sources: ["finish"],
    target: 1,
    xp: 80,
    harder: true,
    suits: (f) => f.playing > 0,
  },
  {
    key: "m_finish1",
    label: "Finish a game",
    period: "month",
    sources: ["finish"],
    target: 1,
    xp: 150,
    suits: (f) => f.playing > 0,
  },
  {
    key: "m_review1",
    label: "Write a review",
    period: "month",
    sources: ["review_short", "review_long"],
    target: 1,
    xp: 150,
  },
  {
    key: "m_post1",
    label: "Post in the community",
    period: "month",
    sources: ["thread", "reply"],
    target: 1,
    xp: 125,
  },
  {
    key: "m_play2",
    label: "Log 2 games you’ve played",
    period: "month",
    sources: ["play"],
    target: 2,
    xp: 125,
    suits: (f) => !f.newcomer,
  },
  // Someone new has years of games to add.
  {
    key: "m_play8",
    label: "Log 8 games you’ve played",
    period: "month",
    sources: ["play"],
    target: 8,
    xp: 125,
    suits: (f) => f.newcomer,
  },
  {
    key: "m_rate2",
    label: "Rate 2 games",
    period: "month",
    sources: ["rate"],
    target: 2,
    xp: 125,
    suits: (f) => f.unrated >= 2,
  },
  {
    key: "m_start2",
    label: "Start 2 games",
    period: "month",
    sources: ["start"],
    target: 2,
    xp: 125,
  },
  {
    key: "m_listed3",
    label: "Add 3 games to your lists",
    period: "month",
    sources: ["list_add"],
    target: 3,
    xp: 125,
  },
  {
    key: "m_reacts3",
    label: "React to 3 posts, reviews or lists",
    period: "month",
    sources: ["react"],
    target: 3,
    xp: 100,
  },
  {
    key: "m_ending3",
    label: "Say how it went for 3 games you’ve played",
    period: "month",
    sources: ["ending"],
    target: 3,
    xp: 125,
    suits: (f) => f.unsaid >= 3,
  },
  {
    key: "m_upvotes3",
    label: "Get 3 reactions or loves on your reviews, posts or lists",
    period: "month",
    sources: ["review_upvote", "post_upvote", "list_upvote"],
    target: 3,
    xp: 150,
    harder: true,
    suits: (f) => f.shared,
  },
  {
    key: "m_friend",
    label: "Make a friend",
    period: "month",
    sources: ["friend"],
    target: 1,
    xp: 125,
    harder: true,
    rarely: (f) => f.friends >= SEVERAL_FRIENDS,
  },
  {
    key: "m_master1",
    label: "Master a game",
    period: "month",
    sources: ["master"],
    target: 1,
    xp: 175,
    harder: true,
    suits: (f) => f.mastered,
  },
  {
    key: "m_finish2",
    label: "Finish 2 games",
    period: "month",
    sources: ["finish"],
    target: 2,
    xp: 200,
    harder: true,
    suits: (f) => f.playing >= 2,
  },
  {
    key: "m_reviews2",
    label: "Write 2 reviews",
    period: "month",
    sources: ["review_short", "review_long"],
    target: 2,
    xp: 200,
    harder: true,
  },
  {
    key: "m_posts3",
    label: "Post 3 times in the community",
    period: "month",
    sources: ["thread", "reply"],
    target: 3,
    xp: 175,
    harder: true,
  },
  {
    key: "m_list1",
    label: "Make a list of 5 games",
    period: "month",
    sources: ["list"],
    target: 1,
    xp: 175,
    harder: true,
  },
  {
    key: "m_rate5",
    label: "Rate 5 games",
    period: "month",
    sources: ["rate"],
    target: 5,
    xp: 150,
    harder: true,
    suits: (f) => f.unrated >= 5,
  },
] as const satisfies readonly QuestDef[];

/** The tasks before v1.2.1, for the names of ones already done and for the
 *  week and month it arrived in, which keep the set they started with. */
export const OLD_QUESTS: readonly QuestDef[] = [
  {
    key: "w_rate3",
    label: "Rate 3 games",
    period: "week",
    sources: ["rate"],
    target: 3,
    xp: 45,
  },
  {
    key: "w_finish1",
    label: "Finish a game",
    period: "week",
    sources: ["finish"],
    target: 1,
    xp: 60,
  },
  {
    key: "w_review1",
    label: "Write a review",
    period: "week",
    sources: ["review_short", "review_long"],
    target: 1,
    xp: 60,
  },
  {
    key: "w_shelve5",
    label: "Add 5 games to your backlog or wishlist",
    period: "week",
    sources: ["shelve"],
    target: 5,
    xp: 30,
  },
  {
    key: "w_post1",
    label: "Post in the community",
    period: "week",
    sources: ["thread", "reply"],
    target: 1,
    xp: 50,
  },
  {
    key: "w_play2",
    label: "Log 2 games you’ve played",
    period: "week",
    sources: ["play"],
    target: 2,
    xp: 50,
  },
  {
    key: "w_list",
    label: "Make a list of 5 games",
    period: "week",
    sources: ["list"],
    target: 1,
    xp: 60,
  },
  {
    key: "m_finish3",
    label: "Finish 3 games",
    period: "month",
    sources: ["finish"],
    target: 3,
    xp: 150,
  },
  {
    key: "m_review3",
    label: "Write 3 reviews",
    period: "month",
    sources: ["review_short", "review_long"],
    target: 3,
    xp: 150,
  },
  {
    key: "m_play8",
    label: "Log 8 games you’ve played",
    period: "month",
    sources: ["play"],
    target: 8,
    xp: 125,
  },
  {
    key: "m_rate10",
    label: "Rate 10 games",
    period: "month",
    sources: ["rate"],
    target: 10,
    xp: 125,
  },
  {
    key: "m_friend",
    label: "Make a friend",
    period: "month",
    sources: ["friend"],
    target: 1,
    xp: 125,
  },
  {
    key: "m_posts5",
    label: "Post 5 times in the community",
    period: "month",
    sources: ["thread", "reply"],
    target: 5,
    xp: 125,
  },
  {
    key: "m_upvotes10",
    label: "Get 10 reactions or loves on your reviews, posts or lists",
    period: "month",
    sources: ["review_upvote", "post_upvote", "list_upvote"],
    target: 10,
    xp: 125,
  },
  {
    key: "m_master1",
    label: "Master a game",
    period: "month",
    sources: ["master"],
    target: 1,
    xp: 175,
  },
];

/** Every task there is or has been, for looking one up by its key. */
export const questDef = (key: string): QuestDef | undefined =>
  (QUESTS as readonly QuestDef[]).find((q) => q.key === key) ??
  OLD_QUESTS.find((q) => q.key === key);

/** A small, stable hash, so a member's quests are the same all period. */
const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** Ledger rows by XP source, as the quests count them. */
export type SourceCounts = Record<string, number>;

/** How often a member has done what a quest asks, over the weeks before. */
const habitOf = (quest: QuestDef, habits: SourceCounts): number =>
  quest.sources.reduce((n, s) => n + (habits[s] ?? 0), 0);

/**
 * One from a pool, stable for the seed, and likelier the more the member
 * does that kind of thing. A weighted draw (u to the power 1/w, highest
 * wins) with the hash standing in for the random number.
 */
const draw = (
  pool: readonly QuestDef[],
  seed: string,
  habits: SourceCounts,
  facts: TaskFacts,
): QuestDef | undefined => {
  let best: QuestDef | undefined;
  let bestScore = -1;
  for (const q of pool) {
    const u = (hash(`${seed}:${q.key}`) + 1) / 4294967297;
    const weight =
      (1 + Math.log2(1 + habitOf(q, habits))) * (q.rarely?.(facts) ? 0.25 : 1);
    const score = u ** (1 / weight);
    if (score > bestScore) {
      best = q;
      bestScore = score;
    }
  }
  return best;
};

/** How far a quest is, from this period's counts. */
export const questCount = (quest: QuestDef, counts: SourceCounts): number =>
  Math.min(quest.target, habitOf(quest, counts));

/** Weeks of history that say what a member usually does. */
export const HABIT_WEEKS = 8;

/** Tokens for each task done, on top of its XP. */
export const TASK_TOKENS = { week: 5, month: 15 } as const;

/** Free swaps of an undone weekly task, each week. Monthly ones stay. */
export const WEEKLY_SWAPS = 1;

export interface QuestSwap {
  slot: number;
  quest: string;
}

/** The tasks a member could be dealt this period. */
const poolFor = (
  kind: Period["kind"],
  facts: TaskFacts | null,
): readonly QuestDef[] =>
  (facts ? (QUESTS as readonly QuestDef[]) : OLD_QUESTS).filter(
    (q) => q.period === kind && (!facts || !q.suits || q.suits(facts)),
  );

/** Whether two tasks count the same thing, so doing one does the other. */
const overlap = (a: QuestDef, b: QuestDef): boolean =>
  a.sources.some((s) => b.sources.includes(s));

/**
 * This period's tasks for a member: 3 a week, 3 a month, each one they can
 * do. The first leans towards what they've done over the last few weeks, the
 * second is something they haven't, and the third takes a bit more doing, so
 * leans towards what they do too. None counts the same thing as another, and
 * none was in the set before (`last`) while there's anything else. Someone
 * who has never rated a game is asked to first. In their first two weeks each
 * weekly one is easy, and tries something they haven't. What suits a member changes
 * as they do it, so the set is dealt once and kept (task_deals). Without
 * facts it deals from the old tasks.
 */
export const dealQuests = (
  userId: string,
  period: Period,
  {
    habits = {},
    facts,
    last = [],
  }: {
    habits?: SourceCounts;
    facts: TaskFacts | null;
    last?: readonly string[];
  },
): QuestDef[] => {
  const pool = poolFor(period.kind, facts);
  const dealt: QuestDef[] = [];
  if (facts && facts.rated === 0) {
    const first = pool.find((q) => q.key === "w_rate1");
    if (first) dealt.push(first);
  }
  const usual = (q: QuestDef) => habitOf(q, habits) > 0;
  for (let slot = dealt.length; slot < 3; slot++) {
    // What it should be, the most important first: each is let go only when
    // nothing left can keep it.
    const apart = (q: QuestDef) => !dealt.some((d) => overlap(d, q));
    const wants: ((q: QuestDef) => boolean)[] =
      period.kind === "week" && facts?.newcomer
        ? [
            apart,
            (q) => !q.harder,
            (q) => !usual(q),
            (q) => !last.includes(q.key),
          ]
        : [
            apart,
            (q) => (q.harder ?? false) === (slot === 2),
            (q) => !last.includes(q.key),
            (q) => usual(q) === (slot !== 1),
          ];
    let from = pool.filter((q) => !dealt.includes(q));
    for (const want of wants) {
      const kept = from.filter(want);
      if (kept.length > 0) from = kept;
    }
    dealt.push(
      draw(from, `${userId}:${period.key}:${slot}`, habits, facts ?? NO_FACTS)!,
    );
  }
  return dealt;
};

/** A kept deal as its tasks, with any swap made since in its slot. */
export const questsOf = (
  keys: readonly string[],
  swaps: readonly QuestSwap[] = [],
): QuestDef[] => {
  const dealt = keys
    .map(questDef)
    .filter((q): q is QuestDef => q !== undefined);
  for (const swap of swaps) {
    const quest = questDef(swap.quest);
    if (quest && dealt[swap.slot] && !dealt.includes(quest))
      dealt[swap.slot] = quest;
  }
  return dealt;
};

/**
 * What a swap puts in a slot: never a task already in the set, and one
 * not done already where there is one, or the swap would hand out a task
 * as it was taken. Null when the pool has nothing left.
 */
export const swapQuest = (
  userId: string,
  period: Period,
  dealt: readonly QuestDef[],
  slot: number,
  {
    habits = {},
    counts = {},
    facts,
  }: {
    habits?: SourceCounts;
    counts?: SourceCounts;
    facts: TaskFacts | null;
  },
): QuestDef | null => {
  const fresh = poolFor(period.kind, facts).filter(
    (q) => !dealt.some((d) => d.key === q.key),
  );
  const open = fresh.filter((q) => questCount(q, counts) < q.target);
  // Nor one the rest of the set would do on its way, while there's another.
  const apart = open.filter(
    (q) => !dealt.some((d, i) => i !== slot && overlap(d, q)),
  );
  return (
    draw(
      [apart, open, fresh].find((list) => list.length > 0) ?? [],
      `${userId}:${period.key}:swap:${slot}`,
      habits,
      facts ?? NO_FACTS,
    ) ?? null
  );
};

/* ----------------------------------------------------------------- types */

export interface QuestState {
  slot: number;
  key: string;
  label: string;
  target: number;
  count: number;
  xp: number;
  tokens: number;
  done: boolean;
  /** Put in this period by a swap. */
  swapped: boolean;
}

export interface StreakWeek {
  /** Its Monday. */
  week: string;
  state: "active" | "shield" | "empty";
}

export interface StreakState {
  weeks: number;
  best: number;
  /** This week has an action in it already. */
  thisWeek: boolean;
  /** Free shield still unused this month. */
  freeShield: boolean;
  /** Bought shields held. */
  spareShields: number;
  /** The last 26 weeks, oldest first, for the graph. */
  history: StreakWeek[];
}

export interface XpGain {
  id: number;
  source: string;
  xp: number;
}

export interface BadgeUnlock {
  badge: string;
  metal: Metal;
  unlockedAt: string;
}

export interface Progress {
  xp: number;
  level: LevelState;
  tokens: number;
  frame: FrameKey | null;
  streak: StreakState;
  quests: {
    week: QuestState[];
    month: QuestState[];
    /** Swaps of an undone weekly task left this week. */
    swapsLeft: number;
  };
  periods: { week: Period; month: Period };
  look: {
    /** What's stored: a frame, "none", or null for the level's best. */
    frameChoice: string | null;
    cardTheme: CardThemeKey;
    nameFont: NameFontKey;
    nameColour: NameColourKey;
    /** Unlocked, by level, badge or the shop. */
    frames: FrameKey[];
    themes: CardThemeKey[];
    fonts: NameFontKey[];
    colours: NameColourKey[];
    reactions: ReactionKey[];
    showcaseSlots: number;
    pinnedListSlots: number;
    pinnedReviewSlots: number;
  };
  /** Only for tabs from before the Get started list went. */
  setup: {
    steps: Record<SetupStepKey, boolean>;
    reward: { xp: number; tokens: number };
  };
  /** Not yet celebrated. */
  unseen: {
    xp: XpGain[];
    badges: BadgeUnlock[];
    tokens: number;
  };
  /** First visit since levels arrived, for a member who was here before. */
  reveal: boolean;
  referralCode: string;
}

export interface BadgeHolding {
  badge: string;
  metal: Metal;
  unlockedAt: string;
  /** Share of members holding at least this metal, 0 to 1. */
  rarity: number;
}

export interface BadgeProgress {
  badge: string;
  value: number;
}

export interface PlayerBadges {
  level: number;
  xp: number;
  frame: FrameKey | null;
  held: BadgeHolding[];
  showcase: string[];
  /** Only for the owner: how far towards each badge's next metal. */
  progress?: BadgeProgress[];
}

export interface ShopEntry {
  item: ShopItemKey;
  kind: ShopKind;
  group: ShopGroup;
  label: string;
  price: number;
  owned: number;
  maxOwned: number;
  affordable: boolean;
}

export interface Shop {
  tokens: number;
  items: ShopEntry[];
}

export interface LeaderboardRow {
  username: string;
  avatarUrl: string | null;
  accent: string;
  level: number;
  frame: FrameKey | null;
  nameFont: NameFontKey;
  nameColour: NameColourKey;
  xp: number;
  rank: number;
  isYou: boolean;
}

/** The site's board shows its top few, then you with one either side. */
export const SITE_BOARD_TOP = 5;
export const SITE_BOARD_AROUND = 1;

/** Someone whose profile you can't see: their place and XP, and nothing
 *  that says who they are. */
export interface HiddenLeaderboardRow {
  hidden: true;
  rank: number;
  xp: number;
  isYou: false;
}

export type SiteLeaderboardRow =
  (LeaderboardRow & { hidden?: false }) | HiddenLeaderboardRow;

/** Everyone with XP, ranked; those whose profiles you can't see keep their
 *  place but not their name. A gap in the ranks is where the top ends and
 *  your stretch begins. */
export interface SiteLeaderboard {
  rows: SiteLeaderboardRow[];
  /** Everyone who earned XP in the period: you on nought have a place
   *  but aren't counted. */
  total: number;
}

export interface XpRule {
  source: string;
  xp: number;
  dailyCap: number | null;
}

/* ---------------------------------------------------------- leaderboard */

export const LEADERBOARD_PERIODS = ["week", "month", "all"] as const;
export type LeaderboardPeriod = (typeof LEADERBOARD_PERIODS)[number];

/** Who sent an invite link, for the page it lands on: only what their
 *  profile card shows anyone. */
export interface ReferralInvite {
  username: string;
  avatarUrl: string | null;
  accent: string;
  level: number;
  frame: FrameKey | null;
  /** What joining is worth to the new member. */
  reward: { xp: number; tokens: number };
}

export interface QuestSwapResult {
  week: QuestState[];
  swapsLeft: number;
}

/** A friend as a gift's recipient: `full` when they can't hold another,
 *  and the price theirs would cost, as a slot's goes up with each held. */
export interface GiftFriend {
  username: string;
  avatarUrl: string | null;
  accent: string;
  full: boolean;
  price: number;
}

/* Raised whenever the card's drawing changes: its URL is cached for good,
   so without this a member whose XP hasn't moved keeps the old picture. */
const PLAYER_CARD_REVISION = 6;

/** The `v` a player card's URL carries: the card changes as XP does. */
export const playerCardVersion = (xp: number): string =>
  `${PLAYER_CARD_REVISION}.${xp}`;
