import { z } from "zod";
// A type only: profile.ts imports this file, and a value import back would
// be a cycle that leaves one side undefined while the other loads.
import type { ProfileVisibility } from "./profile.js";
import type { Game } from "./game.js";
import type { GameStatus, PlayedStatus } from "./gameLog.js";

const VisibilitySchema = z.enum([
  "everyone",
  "friends",
  "private",
]) satisfies z.ZodType<ProfileVisibility>;

/** What a profile's About card can say, besides the bio, which is always
 *  public. Each has a visibility of its own. */
export const ABOUT_FIELDS = [
  "firstName",
  "pronouns",
  "location",
  "website",
  "discord",
  "steam",
  "psn",
  "xbox",
  "switchCode",
  "riot",
  "epic",
  "tiktok",
  "youtube",
  "twitch",
] as const;
export type AboutField = (typeof ABOUT_FIELDS)[number];

/** Names to add someone by on a console or launcher. Copied, never linked. */
export const GAMER_ID_FIELDS = [
  "psn",
  "xbox",
  "switchCode",
  "riot",
  "epic",
] as const satisfies readonly AboutField[];

/** Channels on other sites, each always a link to that site. */
export const CHANNEL_FIELDS = [
  "tiktok",
  "youtube",
  "twitch",
] as const satisfies readonly AboutField[];

/** On the About card beside the fields, but not typed in there: their age,
 *  worked out from a birthday given once, when they joined, and when they
 *  were last on. */
export const ABOUT_FACTS = ["age", "joined", "lastSeen"] as const;
export type AboutFact = (typeof ABOUT_FACTS)[number];

/** Everything on the About card that has a say over who sees it. */
export type AboutKey = AboutField | AboutFact;
export const ABOUT_KEYS: readonly AboutKey[] = [
  ...ABOUT_FIELDS,
  ...ABOUT_FACTS,
];

export type AboutVisibility = Record<AboutKey, ProfileVisibility>;

/** Each field is blank until filled in, and public once it is, which is
 *  why anyone fills them in. The first name can be kept hidden as it's
 *  given, at sign-up; accounts from before that were pinned hidden. An age
 *  starts with friends: members can be 13. When someone joined and was last
 *  on were public before they could be hidden, and stay so until changed. */
export const DEFAULT_ABOUT_VISIBILITY = Object.fromEntries(
  ABOUT_KEYS.map((key) => [
    key,
    key === "age" || (GAMER_ID_FIELDS as readonly string[]).includes(key)
      ? "friends"
      : "everyone",
  ]),
) as AboutVisibility;

/** Where a field starts before its owner says otherwise. The fields added
 *  after the launch rehearsal start no wider than the profile itself, and
 *  nor does a first name: gamer IDs at friends at most, the rest at the
 *  profile's own setting. */
export const aboutDefaultFor = (
  key: AboutKey,
  profile: ProfileVisibility,
): ProfileVisibility =>
  (GAMER_ID_FIELDS as readonly string[]).includes(key)
    ? profile === "private"
      ? profile
      : "friends"
    : key === "firstName" || (CHANNEL_FIELDS as readonly string[]).includes(key)
      ? profile
      : DEFAULT_ABOUT_VISIBILITY[key];

/** The facts a viewer may see. `lastSeen` is a day, YYYY-MM-DD in UTC:
 *  the hour someone was on is more than a profile needs to say. */
export interface ProfileFacts {
  age?: number;
  joined?: string;
  lastSeen?: string;
}

/** Whole years from a birthday to a day, both YYYY-MM-DD. */
export const ageOn = (birthDate: string, today: string): number => {
  const [by, bm, bd] = birthDate.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
};

/** A birthday as Edit profile takes it: a real date, 13 or over, as
 *  signing up asks, and a believable one. */
export const BirthDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
  .refine(
    (v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)),
    "That isn’t a date",
  )
  .refine(
    (v) => ageOn(v, new Date().toISOString().slice(0, 10)) >= 13,
    "You need to be 13 or over",
  )
  .refine(
    (v) => ageOn(v, new Date().toISOString().slice(0, 10)) <= 120,
    "Check the year",
  );

/** The fields a viewer may see, and only those that are filled in. */
export type ProfileAbout = Partial<Record<AboutField, string>>;

// Built from the keys rather than spelled out: it's on every first page.
export const AboutVisibilitySchema = z
  .object(
    Object.fromEntries(ABOUT_KEYS.map((key) => [key, VisibilitySchema])) as {
      [K in AboutKey]: typeof VisibilitySchema;
    },
  )
  .partial()
  .strict();

const STEAM_ID64 = /^7656\d{13}$/;
const STEAM_VANITY = /^[A-Za-z0-9_-]{2,32}$/;
const STEAM_URL =
  /^(?:https?:\/\/)?(?:www\.)?steamcommunity\.com\/(id|profiles)\/([^/?#]+)\/?(?:[?#].*)?$/i;

/**
 * A Steam profile's address from whatever someone pastes: the address
 * itself, a custom name, or the 17-digit id. Null for anything else, so
 * the link on a profile can only ever go to Steam.
 */
export const steamProfileUrl = (input: string): string | null => {
  const value = input.trim();
  const match = STEAM_URL.exec(value);
  if (match) {
    const [, kind, id] = match as unknown as [string, string, string];
    if (kind.toLowerCase() === "profiles") {
      return STEAM_ID64.test(id)
        ? `https://steamcommunity.com/profiles/${id}`
        : null;
    }
    return STEAM_VANITY.test(id) ? `https://steamcommunity.com/id/${id}` : null;
  }
  if (STEAM_ID64.test(value))
    return `https://steamcommunity.com/profiles/${value}`;
  if (STEAM_VANITY.test(value)) return `https://steamcommunity.com/id/${value}`;
  return null;
};

/** A channel's address from a pasted link, an @handle or the bare name.
 *  Null for anything else, so the link can only ever go to that site. */
const channelUrl =
  (host: string, base: string, name: RegExp) =>
  (input: string): string | null => {
    const value = input.trim();
    const handle = (
      new RegExp(
        `^(?:https?://)?(?:www\\.|m\\.)?${host}/([^/?#]+)/?([?#].*)?$`,
        "i",
      ).exec(value)?.[1] ?? value
    ).replace(/^@/, "");
    return name.test(handle) ? base + handle : null;
  };

export const tiktokUrl = channelUrl(
  "tiktok\\.com",
  "https://www.tiktok.com/@",
  /^[\w.]{2,24}$/,
);
export const youtubeUrl = channelUrl(
  "youtube\\.com",
  "https://www.youtube.com/@",
  /^[\w.-]{3,30}$/,
);
export const twitchUrl = channelUrl(
  "twitch\\.tv",
  "https://www.twitch.tv/",
  /^\w{4,25}$/,
);

/** A Switch friend code from its twelve digits, however it was typed. */
export const switchFriendCode = (input: string): string | null => {
  const d = input.replace(/^\s*SW|[\s-]/gi, "");
  return /^\d{12}$/.test(d)
    ? `SW-${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}`
    : null;
};

/** A Discord username, or the older name#1234 form. */
export const DISCORD_USERNAME = /^[A-Za-z0-9_.]{2,32}(?:#\d{4})?$/;

/** Blank clears a field; anything else is held to its own rule. */
const clearable = <T extends z.ZodType>(rule: T) =>
  z
    .union([z.literal(""), rule])
    .nullable()
    .optional();

const linked = (to: (input: string) => string | null, message: string) =>
  clearable(
    z
      .string()
      .trim()
      .max(200, "200 characters at most")
      .refine((v) => to(v) !== null, message),
  );

export const AboutFieldsSchema = z.object({
  psn: clearable(
    z
      .string()
      .trim()
      .regex(/^[A-Za-z][\w-]{2,15}$/, "That isn’t a PSN ID"),
  ),
  xbox: clearable(
    z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9 ]{1,15}(#\d{1,4})?$/, "That isn’t an Xbox gamertag"),
  ),
  switchCode: clearable(
    z
      .string()
      .trim()
      .max(20)
      .refine(
        (v) => switchFriendCode(v) !== null,
        "A friend code is SW and twelve digits",
      ),
  ),
  riot: clearable(
    z
      .string()
      .trim()
      .regex(
        /^[^#]{3,16}#[A-Za-z0-9]{3,5}$/,
        "A Riot ID is a name, # and a tag",
      ),
  ),
  epic: clearable(
    z
      .string()
      .trim()
      .regex(/^[\w .-]{3,16}$/, "That isn’t an Epic name"),
  ),
  tiktok: linked(tiktokUrl, "Paste your TikTok address, or your @name"),
  youtube: linked(
    youtubeUrl,
    "Paste your YouTube channel’s address, or its @handle",
  ),
  twitch: linked(twitchUrl, "Paste your Twitch address, or your channel name"),
  pronouns: clearable(z.string().trim().max(30, "30 characters at most")),
  location: clearable(z.string().trim().max(60, "60 characters at most")),
  website: clearable(
    z
      .string()
      .trim()
      .max(200, "200 characters at most")
      .url("Enter a full address, starting https://")
      .refine((v) => /^https?:\/\//i.test(v), "Only web addresses link out"),
  ),
  discord: clearable(
    z.string().trim().regex(DISCORD_USERNAME, "That isn’t a Discord username"),
  ),
  steam: clearable(
    z
      .string()
      .trim()
      .max(120, "120 characters at most")
      .refine(
        (v) => steamProfileUrl(v) !== null,
        "Paste your Steam profile’s address, or its custom name",
      ),
  ),
});

/** Favourite games: up to six, in order, each once. */
export const MAX_FAVOURITE_GAMES = 6;

export const SetFavouriteGamesSchema = z
  .object({
    gameIds: z
      .array(z.number().int().positive())
      .max(MAX_FAVOURITE_GAMES)
      .refine((ids) => new Set(ids).size === ids.length, "Each game once"),
  })
  .strict();

export type SetFavouriteGamesInput = z.infer<typeof SetFavouriteGamesSchema>;

/** A favourite with the status of its owner's log that speaks for the game,
 *  or null when they have no log of it. Their games are seen by whoever may
 *  see their favourites, so this asks nothing more. */
export interface FavouriteGame extends Game {
  ownerStatus: {
    status: GameStatus;
    playedStatus: PlayedStatus | null;
  } | null;
}
