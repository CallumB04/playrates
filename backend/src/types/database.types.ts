/**
 * Row shapes for the tables in supabase/migrations/, written by hand with
 * the jsonb columns typed. The schema as Postgres has it is generated into
 * database.generated.ts (`npm run db:types -w backend`, from the local
 * stack); CI fails when that file and the migrations disagree.
 */

import type {
  ArtTone,
  EmailMessageStatus,
  GameBackdrop,
  ReleasePrecision,
  GameRequestStatus,
  ThreadTopic,
} from "@playrates/shared";

export interface ProfileRow {
  id: string;
  username: string;
  bio: string;
  avatar_url: string | null;
  last_seen_at: string;
  /** Opt-in. Off filters games flagged has_sexual_content out of listings. */
  show_sexual_content: boolean;
  /** When they confirmed they're 18 or over, which showing sexually
   *  explicit games needs. */
  adult_confirmed_at: string | null;
  first_name: string | null;
  /** YYYY-MM-DD. Only the age it makes is ever shown. Optional for rows
   *  read before it was added. */
  birth_date?: string | null;
  /** IANA zone name. Timestamps render in this; date-only columns do not. */
  timezone: string;
  /** When true, this profile reads as offline to everyone. */
  hide_online: boolean;
  /** Hidden from everyone but friends. Means nothing unless hide_online. */
  online_to_friends?: boolean;
  /** Who may send a friend request: everyone, friends_of_friends or nobody. */
  friend_requests_from?: string;
  /** False keeps their name off the public leaderboards. */
  show_on_leaderboards?: boolean;
  /** When true, the profile page asks search engines not to index it. */
  hide_from_search: boolean;
  /** everyone, friends or private: who sees past this person's profile card. */
  profile_visibility: string;
  /** Chosen profile colour. Null falls back to the hash of the username. */
  accent: string | null;
  /** When the first-login welcome was dismissed. Null shows it. */
  onboarded_at: string | null;
  /** When the owner picked the username. Null asks for one. */
  username_chosen_at: string | null;
  /** Can post patch notes and remove anything in the community. */
  is_admin: boolean;
  /** A game's picture across the top of the profile; null shows none. */
  background_url: string | null;
  /** The game it came from. Null when the game has since gone. */
  background_game_id: number | null;
  /** 0 to 100, top to bottom; null for the default. */
  background_position: number | null;
  pronouns: string | null;
  location: string | null;
  /** http(s) only; the check on the column holds it there. */
  website: string | null;
  discord: string | null;
  /** Always a steamcommunity.com profile address, whatever was typed. */
  steam: string | null;
  /** Gamer IDs and channels; optional for rows read before they were added.
   *  Each channel is always that site's address. */
  psn?: string | null;
  xbox?: string | null;
  switch_code?: string | null;
  riot?: string | null;
  epic?: string | null;
  tiktok?: string | null;
  youtube?: string | null;
  twitch?: string | null;
  /** Each About field's visibility where it differs from the default. */
  about_visibility: Record<string, string>;
  /** Sparse email switches; a key not there is on. */
  email_prefs: Record<string, boolean>;
  /** Kept by a trigger as the sum of xp_events. */
  xp: number;
  /** Kept by a trigger as the sum of token_events. */
  tokens: number;
  /** Chosen frame; null wears the best one the level has earned. */
  frame: string | null;
  card_theme: string | null;
  showcase_badges: string[];
  /** No longer offered; kept so old rows still read. */
  showcase_layout: string;
  effects: string[];
  name_font: string | null;
  pinned_reviews: number[];
  section_order: string[];
  name_colour: string | null;
  pinned_lists: number[];
  referred_by: string | null;
  xp_seen_event_id: number;
  /** Null until a member from before progress has seen their reveal. */
  revealed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlatformRow {
  slug: string;
  display_name: string;
  sort_order: number;
}

export interface GameRow {
  id: number;
  /** Null only on a game from before IGDB, not yet replaced. */
  igdb_id: number | null;
  slug: string;
  title: string;
  /** The title as search matches it; kept by a trigger, never written. */
  search_title?: string | null;
  description: string;
  /** Wide art: link previews and backdrops. */
  cover_url: string | null;
  /** The picture across the top of the game page; a screenshot first. */
  banner_url: string | null;
  /** Whether that picture is dark or pale, and the picture it was read
   *  from. Absent from rows read before the columns were added. */
  art_tone?: ArtTone | null;
  art_tone_url?: string | null;
  /** The pictures a profile can take as its background. Null until someone
   *  first asks for them; empty when IGDB has none. */
  backdrops?: GameBackdrop[] | null;
  /** The portrait cover. Preferred whenever the API hands a game out. */
  box_art_url: string | null;
  release_date: string | null;
  /** How much of release_date is known; null reads as a day. */
  release_precision?: ReleasePrecision | null;
  has_sexual_content: boolean;
  developers: string[];
  publishers: string[];
  website: string | null;
  esrb_rating: string | null;
  /** PEGI's age, "3" to "18". Optional for rows read before it was added. */
  pegi_rating?: string | null;
  /** Only played alone. Null where IGDB doesn't say. */
  single_player?: boolean | null;
  is_trending: boolean;
  /** Where IGDB put it among what is trending; null when it isn't. */
  trending_rank: number | null;
  /** Professional reviews, averaged, 0-100. */
  critic_score: number | null;
  /** How many have rated it on IGDB: the catalogue's "how well known". */
  igdb_rating_count: number | null;
  /** The critic score weighed by that count, kept by a trigger. Absent
   *  from rows read before the column was added. */
  acclaim?: number | null;
  /** IGDB players' time to beat, in seconds: rushed, with some extras, to
   *  100%, and how many sent one. Absent from rows read before them. */
  time_to_beat_hastily?: number | null;
  time_to_beat_normally?: number | null;
  time_to_beat_completely?: number | null;
  time_to_beat_count?: number | null;
  /** The "with extras" time once three agree: what the browse shelves pick
   *  by. */
  time_to_beat_sort?: number | null;
  /** The main story's, or failing that the one with extras, once three
   *  agree: what the library sorts by. */
  time_to_beat_main_sort?: number | null;
  /** When IGDB was last asked for this game's times on their own. */
  time_to_beat_checked_at?: string | null;
  /** IGDB ids of games like it; resolved against the catalogue on read. */
  similar_igdb_ids: number[];
  /** IGDB's series (a franchise, stored negative, where there is none). */
  series_id: number | null;
  series_name: string | null;
  /** Other covers: IGDB image ids, with what each one is. */
  alt_covers: { imageId: string; label: string }[];
  /** IGDB's other names for it ("GTA V"), which search also matches. */
  alt_names: string[];
  /** Their search keys, space apart; kept by a trigger, never written. */
  search_alt?: string;
  /** Copies of the game's genre, platform and system links, which the
   *  library filters on; kept by a trigger, never written. */
  genre_slugs?: string[];
  platform_slugs?: string[];
  system_slugs?: string[];
  /** PlayRates logs for this game, maintained by a trigger. */
  log_count: number;
  /** Mean PlayRates rating, also maintained by a trigger. */
  avg_rating: number | null;
  rating_count: number;
  synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GamePlatformRow {
  game_id: number;
  platform_slug: string;
}

export interface PlatformSystemRow {
  slug: string;
  display_name: string;
  platform_slug: string;
  sort_order: number;
}

export interface GameSystemRow {
  game_id: number;
  system_slug: string;
}

export interface GenreRow {
  slug: string;
  name: string;
}

export interface GameGenreRow {
  game_id: number;
  genre_slug: string;
}

export interface GameLogRow {
  id: number;
  user_id: string;
  game_id: number;
  status: string;
  played_status: string | null;
  rating: number | null;
  hours_played: number | null;
  hours_to_beat: number | null;
  start_date: string | null;
  finish_date: string | null;
  platform_slug: string | null;
  system_slug: string | null;
  achievements_total: number | null;
  achievements_completed: number | null;
  /** Generated: completed / total, null when there is nothing to divide. */
  completion: number | null;
  /** Generated: the later of start and finish, null when neither is set. */
  last_played: string | null;
  /** 1 to 5 flames on a backlog log, otherwise null (a CHECK holds it). */
  hype: number | null;
  /** Category scores, 1 to 10 each, when it was rated that way. Absent
   *  from rows read before the column. */
  rating_breakdown?: Record<string, number> | null;
  created_at: string;
  updated_at: string;
}

export interface ReviewRow {
  id: number;
  user_id: string;
  game_id: number;
  /** The log it reviews: one console's run of the game. */
  log_id: number;
  body: string;
  is_public: boolean;
  /** Hides the body until a reader asks to see it. */
  contains_spoilers: boolean;
  /** The review with its formatting; `body` is its plain text. Null for a
   *  review written as plain text. */
  rich_body: unknown;
  created_at: string;
  updated_at: string;
}

/** Row shape of the game_log_rollups view: a person's logs of one game. */
export interface GameLogRollupRow {
  user_id: string;
  game_id: number;
  log_count: number;
  latest_log_id: number;
  statuses: string[];
  played_endings: string[];
  rating: number | null;
  hours_played: number | null;
  completion: number | null;
  last_played: string | null;
  updated_at: string;
  game_title: string;
  game_avg_rating: number | null;
  game_critic_score: number | null;
  game_release_date: string | null;
  hours_to_beat: number | null;
  first_added_at: string;
  /** The best played log's ending, mastered 4 down to none 0; null unplayed. */
  ending_rank: number | null;
  /** The most hyped backlog log's flames; null off the backlog. */
  hype: number | null;
}

/** What user_log_stats() returns. */
export interface UserLogStatsRow {
  log_count: number;
  game_count: number;
  played: number;
  playing: number;
  backlog: number;
  wishlist: number;
  hours_played: number | null;
  average_rating: number | null;
  rated_games: number;
}

export interface FriendshipRow {
  user_a_id: string;
  user_b_id: string;
  status: "pending" | "accepted" | "declined";
  requested_by: string;
  created_at: string;
  updated_at: string;
}

export interface BlockRow {
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

/** Row shape of the friend_edges view. */
export interface FriendEdgeRow {
  user_id: string;
  friend_id: string;
  status: "pending" | "accepted" | "declined";
  requested_by: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationRow {
  id: number;
  user_id: string;
  /** Open text, not an enum — see the notifications migration. */
  kind: string;
  actor_id: string | null;
  /** Per-kind extras, so a new kind needs no column. */
  data: Record<string, unknown>;
  dedupe_key: string | null;
  read_at: string | null;
  archived_at: string | null;
  created_at: string;
}

export interface CommunityThreadRow {
  id: number;
  subject_kind: "game" | "patch_notes" | "topic";
  /** Set exactly when subject_kind is 'game'. */
  game_id: number | null;
  /** Set exactly when subject_kind is 'topic'. Absent before the column. */
  topic?: ThreadTopic | null;
  title: string;
  author_id: string | null;
  created_at: string;
  last_activity_at: string;
}

export interface GameRequestRow {
  id: number;
  user_id: string;
  title: string;
  note: string | null;
  status: GameRequestStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface CommunityMessageRow {
  id: number;
  thread_id: number;
  parent_id: number | null;
  author_id: string | null;
  /** Tiptap document JSON. Null once deleted. */
  body: unknown;
  is_opening: boolean;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  /** A patch notes entry's changes, as written. Null on anything else. */
  patch_note?: unknown;
}

/** Written by triggers on the tables it describes. No foreign keys: it
 *  outlives what it describes. */
export interface ActivityEventRow {
  id: number;
  actor_id: string | null;
  kind: string;
  game_id: number | null;
  subject_id: string | null;
  data: Record<string, unknown>;
  created_at: string;
}

/** activity_events joined to the names and covers it points at. */
export interface AdminActivityFeedRow extends ActivityEventRow {
  actor_username: string | null;
  actor_avatar_url: string | null;
  actor_accent: string | null;
  game_title: string | null;
  game_cover_url: string | null;
  subject_username: string | null;
  message_excerpt: string | null;
}

export interface GameEventRow {
  id: number;
  kind: string;
  game_id: number | null;
  source: string | null;
  actor_id: string | null;
  data: Record<string, unknown>;
  created_at: string;
}

export interface AdminGameFeedRow extends GameEventRow {
  game_title: string | null;
  game_slug: string | null;
  game_cover_url: string | null;
  game_is_trending: boolean | null;
  game_igdb_id: number | null;
  actor_username: string | null;
}

export interface AdminUserDirectoryRow {
  id: string;
  username: string;
  avatar_url: string | null;
  accent: string | null;
  is_admin: boolean;
  created_at: string;
  last_seen_at: string;
  onboarded_at: string | null;
  log_count: number;
  review_count: number;
  message_count: number;
  friend_count: number;
  active_day_count: number;
}

export interface IgdbUsageDayRow {
  /** YYYY-MM-DD, UTC. */
  day: string;
  requests: number;
  failures: number;
  last_request_at: string | null;
  last_failure_at: string | null;
  last_error: string | null;
}

export interface ServerErrorRow {
  id: number;
  status: number;
  code: string;
  method: string;
  path: string;
  message: string;
  request_id: string | null;
  user_id: string | null;
  stack: string | null;
  created_at: string;
}

/** One row of admin_cohorts(). */
export interface AdminCohortRow {
  week: string;
  signed_up: number;
  onboarded: number;
  logged_three: number;
  week_due: number;
  back_week: number;
  month_due: number;
  back_month: number;
  referred: number;
  referred_onboarded: number;
  referred_going: number;
  referred_week_due: number;
  referred_back_week: number;
}

/** What admin_staying returns for a period's signups. */
export interface AdminStayingRow {
  joined: number;
  onboarded: number;
  logged_three: number;
  week_due: number;
  back_week: number;
  month_due: number;
  back_month: number;
  invited: number;
  invited_week_due: number;
  invited_back_week: number;
}

/** One day of admin_return_curve. */
export interface AdminReturnRow {
  day: number;
  due: number;
  back: number;
  invited_due: number;
  invited_back: number;
}

export interface ClientErrorRow {
  id: number;
  message: string;
  stack: string | null;
  path: string;
  user_agent: string | null;
  build: string | null;
  user_id: string | null;
  created_at: string;
}

export interface AnnouncementRow {
  id: number;
  tone: string;
  title: string;
  body: string;
  link_path: string | null;
  sent_by: string | null;
  recipient_count: number;
  created_at: string;
  retracted_at: string | null;
  /** The patch-notes entry this announces, when it announces one. */
  patch_note_message_id: number | null;
  /** The Resend broadcast that emailed it, and when; null when it wasn't. */
  email_broadcast_id: string | null;
  emailed_at: string | null;
}

/** announcements with how many copies have been read. */
export interface AnnouncementCardRow extends AnnouncementRow {
  read_count: number;
}

/** An email that went out under a key, so it doesn't go twice. */
export interface EmailLogRow {
  id: number;
  user_id: string;
  kind: string;
  ref: string;
  sent_at: string;
}

/** One email to one person, and where it got to. */
export interface EmailMessageRow {
  id: number;
  user_id: string | null;
  to_address: string;
  kind: string;
  subject: string;
  status: EmailMessageStatus;
  resend_id: string | null;
  broadcast_id: string | null;
  detail: string | null;
  sent_at: string;
  updated_at: string;
}

/** email_messages with its member, as the admin's log reads it. */
export interface EmailMessageWithMember extends EmailMessageRow {
  profiles: Pick<
    ProfileRow,
    "id" | "username" | "avatar_url" | "accent"
  > | null;
}

/** One row of email_send_totals(): sends added up by day, kind and
 *  outcome. */
export interface EmailSendTotalRow {
  day: string;
  kind: string;
  status: "sent" | "capped" | "failed";
  transactional: boolean;
  /** Rows: a broadcast, or a send of one or more emails. */
  sends: number;
  recipients: number;
}

/** One row of member_emails(): a member with a confirmed address. */
export interface MemberEmailRow {
  id: string;
  email: string;
  username: string;
  email_prefs: Record<string, boolean>;
}

/** One row of wishlist_releases_on(). */
export interface WishlistReleaseRow {
  user_id: string;
  game_id: number;
  title: string;
  slug: string;
  cover_url: string | null;
}

/** One row of admin_series(). */
export interface AdminSeriesRow {
  bucket: string;
  signups: number;
  logs: number;
  reviews: number;
  threads: number;
  messages: number;
  active: number;
  active_week: number;
}

export interface FeedbackRow {
  id: number;
  user_id: string;
  rating: number | null;
  kind: string | null;
  message: string | null;
  page: string | null;
  created_at: string;
  read_at: string | null;
}

export interface FeedbackAskRow {
  user_id: string;
  asked_at: string;
}

/** One row of follow_ups. */
export interface FollowUpRow {
  user_id: string;
  kind: "favourite" | "review" | "friend" | "next";
  game_id: number;
  made_at: string;
}

/** One row of follow_up_facts(). */
export interface FollowUpFactsRow {
  rating: number | null;
  /** Finished, mastered, shelved or retired. */
  done: boolean;
  reviewed: boolean;
  favourite: boolean;
  /** How many favourites they have. */
  favourites: number;
  adult: boolean;
  /** A friend with a review of it they can read. */
  friend: string | null;
  friend_review_id: number | null;
  /** Other games on their backlog, not counting any they're playing. */
  backlog: number;
  /** Other games they're playing. */
  playing: number;
  /** The kind of offer they had last, whatever game it was about. */
  last_offer: string | null;
}

/** One row of first_steps_members(). */
export interface FirstStepsRow {
  user_id: string;
  aim: string | null;
  /** What the ones before were about. */
  told: string[];
  games: number;
  playing: number;
  backlog: number;
  wishlist: number;
  favourites: number;
  /** The last game they played and gave no rating. */
  rate_id: number | null;
  rate_title: string | null;
  rate_cover: string | null;
  /** One from their wishlist that's out, or nearly. */
  wish_id: number | null;
  wish_title: string | null;
  wish_cover: string | null;
  wish_date: string | null;
  friends: number;
  lists: number;
  /** Whether they've a picture or a background of their own. */
  look: boolean;
  /** The game they rated highest, 8 or more, and haven't reviewed. */
  review_id: number | null;
  review_title: string | null;
  review_cover: string | null;
}

/** One row of game_news_on(). */
export interface GameNewsRow {
  user_id: string;
  about: "wishlist" | "series";
  game_id: number;
  title: string;
  cover_url: string | null;
  finished: string | null;
}

export interface ContentReportRow {
  id: number;
  reporter_id: string | null;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
}
