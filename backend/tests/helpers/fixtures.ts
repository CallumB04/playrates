import type {
  CommunityMessageRow,
  CommunityThreadRow,
  FriendshipRow,
  GameLogRow,
  GameRow,
  GenreRow,
  NotificationRow,
  PlatformRow,
  PlatformSystemRow,
  ProfileRow,
  ReviewRow,
} from "../../src/types/database.types.js";
import type { ExternalGame } from "../../src/providers/games/GamesProvider.js";
import type { EventRow } from "../../src/modules/events/events.repository.js";
import type {
  AwardCategoryRow,
  AwardNomineeRow,
  AwardShowRow,
} from "../../src/modules/events/awards/awards.repository.js";
import { USER_A, USER_B } from "./buildTestApp.js";

const NOW = new Date().toISOString();
const LONG_AGO = new Date("2020-01-01T00:00:00.000Z").toISOString();

export const buildProfile = (
  overrides: Partial<ProfileRow> = {},
): ProfileRow => ({
  id: USER_A,
  username: "devuser",
  bio: "",
  avatar_url: null,
  // recent, so `online` derives to true unless a test says otherwise
  show_sexual_content: false,
  adult_confirmed_at: null,
  first_name: null,
  timezone: "UTC",
  hide_online: false,
  hide_from_search: false,
  profile_visibility: "everyone",
  accent: "indigo",
  // An account from before the welcome existed; a new one overrides to null.
  onboarded_at: LONG_AGO,
  // Typed at signup; a Google or Discord account overrides to null.
  username_chosen_at: LONG_AGO,
  is_admin: false,
  background_url: null,
  background_game_id: null,
  background_position: null,
  pronouns: null,
  location: null,
  website: null,
  discord: null,
  steam: null,
  about_visibility: {},
  email_prefs: {},
  xp: 0,
  tokens: 0,
  frame: null,
  card_theme: null,
  showcase_badges: [],
  showcase_layout: "row",
  effects: [],
  name_font: null,
  pinned_reviews: [],
  section_order: [],
  name_colour: null,
  pinned_lists: [],
  referred_by: null,
  xp_seen_event_id: 0,
  // Already seen: a fresh account has no history to reveal.
  revealed_at: LONG_AGO,
  last_seen_at: NOW,
  created_at: LONG_AGO,
  updated_at: LONG_AGO,
  ...overrides,
});

export const buildGame = (overrides: Partial<GameRow> = {}): GameRow => ({
  id: 1,
  igdb_id: 1942,
  slug: "the-witcher-3-wild-hunt",
  title: "The Witcher 3: Wild Hunt",
  description: "An open world RPG.",
  cover_url: "https://example.test/cover.jpg",
  banner_url: null,
  box_art_url: null,
  release_date: "2015-05-18",
  developers: ["Valve"],
  publishers: ["Valve"],
  website: "https://example.test/game",
  esrb_rating: "Mature",
  has_sexual_content: false,
  is_trending: true,
  trending_rank: null,
  critic_score: 92,
  igdb_rating_count: 100,
  similar_igdb_ids: [],
  series_id: null,
  series_name: null,
  alt_covers: [],
  alt_names: [],
  log_count: 0,
  avg_rating: null,
  rating_count: 0,
  synced_at: NOW,
  created_at: LONG_AGO,
  updated_at: LONG_AGO,
  ...overrides,
});

export const buildGameLog = (
  overrides: Partial<GameLogRow> = {},
): GameLogRow => ({
  id: 1,
  user_id: USER_A,
  game_id: 1,
  status: "played",
  played_status: "finished",
  rating: 9.25,
  hours_played: 60,
  hours_to_beat: null,
  start_date: null,
  finish_date: null,
  platform_slug: "steam",
  system_slug: "steam",
  achievements_total: null,
  achievements_completed: null,
  completion: null,
  last_played: null,
  hype: null,
  created_at: LONG_AGO,
  updated_at: LONG_AGO,
  ...overrides,
});

export const buildReview = (overrides: Partial<ReviewRow> = {}): ReviewRow => ({
  id: 1,
  user_id: USER_A,
  game_id: 1,
  // buildGameLog's default id: the log this review hangs off.
  log_id: 1,
  body: "Still the benchmark for open world side quests.",
  is_public: true,
  contains_spoilers: false,
  rich_body: null,
  created_at: LONG_AGO,
  updated_at: LONG_AGO,
  ...overrides,
});

export const buildFriendship = (
  overrides: Partial<FriendshipRow> = {},
): FriendshipRow => ({
  user_a_id: USER_A,
  user_b_id: USER_B,
  status: "pending",
  requested_by: USER_A,
  created_at: LONG_AGO,
  updated_at: LONG_AGO,
  ...overrides,
});

export const buildPlatform = (
  overrides: Partial<PlatformRow> = {},
): PlatformRow => ({
  slug: "steam",
  display_name: "Steam",
  sort_order: 10,
  ...overrides,
});

export const buildPlatformSystem = (
  overrides: Partial<PlatformSystemRow> = {},
): PlatformSystemRow => ({
  slug: "steam",
  display_name: "Steam",
  platform_slug: "steam",
  sort_order: 10,
  ...overrides,
});

/** Two users, one game, one platform — enough for most route tests. */
export const buildGenre = (overrides: Partial<GenreRow> = {}): GenreRow => ({
  slug: "action",
  name: "Action",
  ...overrides,
});

export const buildNotification = (
  overrides: Partial<NotificationRow> = {},
): NotificationRow => ({
  id: 1,
  user_id: USER_A,
  kind: "welcome",
  actor_id: null,
  data: {},
  dedupe_key: "welcome",
  read_at: null,
  archived_at: null,
  created_at: LONG_AGO,
  ...overrides,
});

/** A one-paragraph Tiptap document. */
export const doc = (text = "Hello there.") => ({
  type: "doc" as const,
  content: [
    { type: "paragraph" as const, content: [{ type: "text" as const, text }] },
  ],
});

export const buildThread = (
  overrides: Partial<CommunityThreadRow> = {},
): CommunityThreadRow => ({
  id: 1,
  subject_kind: "game",
  game_id: 1,
  title: "Best side quest?",
  author_id: USER_A,
  created_at: NOW,
  last_activity_at: NOW,
  ...overrides,
});

export const buildMessage = (
  overrides: Partial<CommunityMessageRow> = {},
): CommunityMessageRow => ({
  id: 1,
  thread_id: 1,
  parent_id: null,
  author_id: USER_A,
  body: doc(),
  is_opening: false,
  created_at: NOW,
  edited_at: null,
  deleted_at: null,
  ...overrides,
});

export const baseSeed = () => ({
  profiles: [
    buildProfile(),
    buildProfile({ id: USER_B, username: "frienduser" }),
  ],
  games: [buildGame()],
  gamePlatforms: [{ game_id: 1, platform_slug: "steam" }],
  gameSystems: [{ game_id: 1, system_slug: "steam" }],
  platforms: [buildPlatform()],
  platformSystems: [buildPlatformSystem()],
  genres: [buildGenre(), buildGenre({ slug: "indie", name: "Indie" })],
});

/** A game as IGDB describes it, before it is imported. */
export const buildExternalGame = (id: number, title = `Game ${id}`): ExternalGame => ({
  externalId: id,
  slug: `game-${id}`,
  title,
  description: "",
  coverUrl: null,
  boxArtUrl: null,
  bannerUrl: null,
  releaseDate: "2026-09-20",
  platformSlugs: [],
  systemSlugs: [],
  genres: [],
  developers: [],
  publishers: [],
  website: null,
  esrbRating: null,
  hasSexualContent: false,
  criticScore: null,
  igdbRatingCount: null,
  similarIds: [],
  series: null,
  altCovers: [],
  altNames: [],
});

/** An awards night, published, with picks open until well after any test
 *  runs. */
export const buildEvent = (overrides: Partial<EventRow> = {}): EventRow => ({
  id: 1,
  slug: "the-game-awards-2026",
  kind: "awards",
  name: "The Game Awards 2026",
  tagline: "Gaming’s biggest night.",
  about: "Gaming’s biggest night.\n\nPick a winner in every category.",
  starts_at: "2099-12-11T03:30:00.000Z",
  ends_at: null,
  organiser: "The Game Awards",
  organiser_url: "https://thegameawards.com",
  watch_url: "https://thegameawards.com",
  logo: "the-game-awards",
  published_at: LONG_AGO,
  created_at: LONG_AGO,
  updated_at: LONG_AGO,
  ...overrides,
});

export const buildAwardShow = (
  overrides: Partial<AwardShowRow> = {},
): AwardShowRow => ({
  event_id: 1,
  picks_close_at: "2099-12-11T03:30:00.000Z",
  results_at: null,
  ...overrides,
});

export const buildAwardCategory = (
  overrides: Partial<AwardCategoryRow> = {},
): AwardCategoryRow => ({
  id: 10,
  event_id: 1,
  slug: "game-of-the-year",
  name: "Game of the Year",
  blurb: "",
  section: "",
  position: 0,
  headline: true,
  ...overrides,
});

export const buildAwardNominee = (
  overrides: Partial<AwardNomineeRow> = {},
): AwardNomineeRow => ({
  id: 100,
  category_id: 10,
  game_id: 1,
  label: null,
  detail: null,
  position: 0,
  won: false,
  image_url: null,
  ...overrides,
});
