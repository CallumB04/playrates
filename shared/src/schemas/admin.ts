import { z } from "zod";
import { PaginationSchema } from "./common.js";
import type { ProfileAccent } from "./profileAccent.js";
import type { OnboardingAim, OnboardingStep } from "./onboarding.js";
import type { JoinStep } from "./welcome.js";
import type { AdminWrappedWaiting } from "./wrapped.js";
import {
  announcementBodyBadLinks,
  announcementBodyText,
} from "../announcementBody.js";

// Ranges and overview ------------------------------------------------------------

export const ADMIN_RANGES = ["7d", "30d", "90d", "12m"] as const;
export type AdminRange = (typeof ADMIN_RANGES)[number];

export const AdminRangeQuerySchema = z.object({
  range: z.enum(ADMIN_RANGES).default("30d"),
});

export type AdminBucket = "day" | "week";

/** Things made per bucket, and who was around. */
export interface AdminSeriesPoint {
  /** YYYY-MM-DD, UTC. The Monday, for a weekly bucket. */
  bucket: string;
  signups: number;
  logs: number;
  reviews: number;
  threads: number;
  messages: number;
  /** Distinct people active within the bucket. */
  active: number;
  /** Distinct people active in the seven days ending on the bucket. */
  activeWeek: number;
}

/** How progress is going, across every member: for balancing it. */
export interface AdminProgress {
  members: number;
  xp: { total: number; average: number; lastWeek: number };
  tokens: { held: number; earned: number; spent: number; gifted: number };
  /** Members in each band of levels, low to high. */
  levels: { label: string; members: number }[];
  topPlayers: {
    username: string;
    avatarUrl: string | null;
    accent: ProfileAccent;
    level: number;
    xp: number;
  }[];
  /** The last 30 days, most XP first. */
  xpBySource: { source: string; xp: number; events: number }[];
  /** Holders of each badge at each metal. */
  badges: { badge: string; metal: number; holders: number }[];
  /** Bought or gifted, most tokens first. */
  shop: { item: string; sold: number; tokens: number }[];
  reactions: { reaction: string; count: number }[];
  tasks: { thisWeek: number; thisMonth: number };
  referrals: { joined: number; active: number };
  setupDone: number;
  /** Members from before progress still to see their reveal. */
  revealWaiting: number;
}

export interface AdminTotals {
  users: number;
  onboarded: number;
  logs: number;
  reviews: number;
  threads: number;
  messages: number;
  games: number;
  friendships: number;
  online: number;
  dau: number;
  wau: number;
  mau: number;
}

export interface AdminPeriodFigure {
  current: number;
  previous: number;
  /** Fractional change on the previous period. Null when it grew from zero,
   *  which has no percentage. */
  change: number | null;
}

export const ADMIN_PERIOD_FIELDS = [
  "signups",
  "logs",
  "reviews",
  "threads",
  "messages",
] as const;
export type AdminPeriodField = (typeof ADMIN_PERIOD_FIELDS)[number];

export interface AdminOverview {
  range: AdminRange;
  bucket: AdminBucket;
  /** The current period's first and last bucket, inclusive. */
  from: string;
  to: string;
  totals: AdminTotals;
  period: Record<AdminPeriodField, AdminPeriodFigure>;
  /** Weekly active people now, against a week earlier. */
  activeWeek: AdminPeriodFigure;
  /** The current period only; the previous one is folded into `period`. */
  series: AdminSeriesPoint[];
}

export const ADMIN_METRICS = [
  "users",
  "logs",
  "reviews",
  "community",
  "games",
] as const;
export type AdminMetric = (typeof ADMIN_METRICS)[number];

export const AdminMetricParamSchema = z.object({
  metric: z.enum(ADMIN_METRICS),
});

export interface AdminRankedGame {
  id: number;
  title: string;
  coverUrl: string | null;
  count: number;
}

export interface AdminRankedUser {
  username: string;
  avatarUrl: string | null;
  accent: ProfileAccent;
  count: number;
}

export interface AdminUsersDetail {
  metric: "users";
  lastSeen: {
    online: number;
    today: number;
    week: number;
    month: number;
    total: number;
  };
  onboarded: number;
  mostActive: AdminRankedUser[];
}

export interface AdminLogsDetail {
  metric: "logs";
  byStatus: Record<string, number>;
  byPlayedStatus: Record<string, number>;
  /** 0–1, of every log. */
  ratedShare: number | null;
  averageRating: number | null;
  topGames: AdminRankedGame[];
}

export interface AdminReviewsDetail {
  metric: "reviews";
  public: number;
  private: number;
  spoilers: number;
  upvotes: number;
  topGames: AdminRankedGame[];
}

export interface AdminCommunityDetail {
  metric: "community";
  upvotes: number;
  replies: number;
  topThreads: { id: number; title: string; count: number }[];
}

export interface AdminGamesDetail {
  metric: "games";
  total: number;
  added: number;
  withCover: number;
  withBoxArt: number;
  withDescription: number;
  /** Games that came from IGDB, rather than from before it. */
  fromIgdb: number;
  trending: number;
  mostLogged: AdminRankedGame[];
}

export type AdminMetricDetail =
  | AdminUsersDetail
  | AdminLogsDetail
  | AdminReviewsDetail
  | AdminCommunityDetail
  | AdminGamesDetail;

// Feeds --------------------------------------------------------------------------

/** Newest first, paged by id: `before` is the last id of the previous page. */
export const CursorQuerySchema = z.object({
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

export interface CursorPage<T> {
  data: T[];
  /** Pass back as `before` for the next page. Null at the end. */
  nextBefore: number | null;
}

export const ACTIVITY_GROUPS = {
  account: [
    "signup",
    "onboarded",
    "profile_updated",
    "email_prefs_changed",
    "account_deleted",
  ],
  logs: ["log_added", "log_updated", "log_removed"],
  reviews: [
    "review_posted",
    "review_edited",
    "review_removed",
    "review_upvoted",
  ],
  community: [
    "thread_created",
    "thread_removed",
    "message_posted",
    "message_edited",
    "message_deleted",
    "message_upvoted",
  ],
  lists: [
    "list_created",
    "list_updated",
    "list_deleted",
    "list_game_added",
    "list_game_removed",
    "list_loved",
  ],
  gaming25: ["g25_picked", "g25_unpicked", "g25_completed", "g25_loved"],
  events: ["award_picked", "reveal_hyped"],
  features: [
    "wrapped_opened",
    "pick_used",
    "import_finished",
    "game_requested",
  ],
  progress: [
    "level_up",
    "badge_earned",
    "task_done",
    "task_swapped",
    "streak_kept",
    "chest_opened",
    "setup_done",
  ],
  shop: ["item_bought", "background_bought", "gift_sent", "tokens_granted"],
  social: [
    "friend_requested",
    "friend_accepted",
    "friend_removed",
    "referral_joined",
    "referral_active",
  ],
  moderation: [
    "report_filed",
    "report_resolved",
    "member_blocked",
    "announcement_sent",
    "announcement_emailed",
    "announcement_retracted",
  ],
} as const;

export type ActivityGroup = keyof typeof ACTIVITY_GROUPS;
export type ActivityKind = (typeof ACTIVITY_GROUPS)[ActivityGroup][number];

export const ACTIVITY_GROUP_NAMES = Object.keys(ACTIVITY_GROUPS) as [
  ActivityGroup,
  ...ActivityGroup[],
];

export const ACTIVITY_KINDS = Object.values(ACTIVITY_GROUPS).flat() as [
  ActivityKind,
  ...ActivityKind[],
];

export const activityGroupOf = (kind: string): ActivityGroup | null =>
  ACTIVITY_GROUP_NAMES.find((group) =>
    (ACTIVITY_GROUPS[group] as readonly string[]).includes(kind),
  ) ?? null;

/** How far back the activity log looks; none is all of it. */
export const ACTIVITY_PERIODS = {
  day: 1,
  week: 7,
  month: 30,
  quarter: 90,
} as const;
export type ActivityPeriod = keyof typeof ACTIVITY_PERIODS;
const ACTIVITY_PERIOD_NAMES = Object.keys(ACTIVITY_PERIODS) as [
  ActivityPeriod,
  ...ActivityPeriod[],
];

/** Who, what game and how far back: shared by the feed and its counts. */
export const AdminActivityScopeSchema = z.object({
  userId: z.guid().optional(),
  gameId: z.coerce.number().int().positive().optional(),
  period: z.enum(ACTIVITY_PERIOD_NAMES).optional(),
});

export type AdminActivityScope = z.infer<typeof AdminActivityScopeSchema>;

export const AdminActivityQuerySchema = CursorQuerySchema.merge(
  AdminActivityScopeSchema,
).extend({
  group: z.enum(ACTIVITY_GROUP_NAMES).optional(),
  kind: z.enum(ACTIVITY_KINDS).optional(),
});

export type AdminActivityQuery = z.infer<typeof AdminActivityQuerySchema>;

/** How many of each kind there are in a scope, for the filters. */
export type AdminActivityCounts = Partial<Record<ActivityKind, number>>;

/** The reader's time zone, which decides where one day's runs end. */
const TimeZoneSchema = z
  .string()
  .max(64)
  .refine(
    (zone) => {
      try {
        new Intl.DateTimeFormat("en-GB", { timeZone: zone });
        return true;
      } catch {
        return false;
      }
    },
    { message: "Not a time zone" },
  )
  .default("UTC");

export const AdminActivityRunsQuerySchema = AdminActivityQuerySchema.extend({
  zone: TimeZoneSchema,
});
export type AdminActivityRunsQuery = z.infer<
  typeof AdminActivityRunsQuerySchema
>;

/** What's in one run: its newest event names it. */
export const AdminActivityRunParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
export const AdminActivityRunQuerySchema = CursorQuerySchema.merge(
  AdminActivityScopeSchema.pick({ gameId: true, period: true }),
).extend({ zone: TimeZoneSchema });
export type AdminActivityRunQuery = z.infer<typeof AdminActivityRunQuerySchema>;

export interface AdminPerson {
  id: string;
  username: string;
  avatarUrl: string | null;
  accent: ProfileAccent;
}

export interface AdminGameRef {
  id: number;
  title: string;
  coverUrl: string | null;
}

export interface AdminActivityEvent {
  id: number;
  kind: string;
  group: ActivityGroup | null;
  createdAt: string;
  /** Null once the account is gone. */
  actor: AdminPerson | null;
  game: AdminGameRef | null;
  subjectId: string | null;
  /** The other person, for friendship events. */
  subjectUsername: string | null;
  /** A message's words as they stand now, or a review's opening. */
  excerpt: string | null;
  data: Record<string, unknown>;
}

/** The same person doing the same kind of thing on the same day. */
export interface AdminActivityRun {
  latest: AdminActivityEvent;
  /** One, for something done once. */
  count: number;
  startedAt: string;
  /** Its newest few, the latest among them, to draw it by. */
  samples: AdminActivityEvent[];
}

// Users --------------------------------------------------------------------------

export const ADMIN_USER_SORTS = ["recent", "joined", "active", "logs"] as const;

export const AdminUsersQuerySchema = PaginationSchema.extend({
  q: z.string().trim().max(24).optional(),
  sort: z.enum(ADMIN_USER_SORTS).default("recent"),
});

export type AdminUsersQuery = z.infer<typeof AdminUsersQuerySchema>;

export const AdminUserIdParamSchema = z.object({
  id: z.guid(),
});

export interface AdminUserDetail extends AdminUserSummary {
  /** Days they used PlayRates in the last twelve weeks, YYYY-MM-DD, UTC. */
  activeDays: string[];
}

export interface AdminUserSummary extends AdminPerson {
  isAdmin: boolean;
  createdAt: string;
  lastSeenAt: string;
  onboardedAt: string | null;
  online: boolean;
  logCount: number;
  reviewCount: number;
  messageCount: number;
  friendCount: number;
  /** Distinct days they have opened PlayRates, ever. Not days since joining. */
  activeDayCount: number;
  /** The furthest they got on their way in, "done" once finished. Only on
   *  the list of people, and missing from an API older than it. */
  step?: JoinStep | OnboardingStep;
  /** What they said brings them here. Null hasn't said, or joined before
   *  they were asked. On the list, with `step`. */
  aim?: OnboardingAim | null;
}

// Games --------------------------------------------------------------------------

export const GAME_EVENT_GROUPS = {
  added: ["game_added", "igdb_import"],
  content: [
    "cover_updated",
    "box_art_updated",
    "description_pulled",
    "release_date_changed",
    "title_changed",
    "details_resynced",
  ],
  pulls: ["search_pull", "manual_pull"],
  failures: ["details_backfill_failed"],
  controls: ["trending_set", "trending_cleared"],
} as const;

export type GameEventGroup = keyof typeof GAME_EVENT_GROUPS;
export type GameEventKind = (typeof GAME_EVENT_GROUPS)[GameEventGroup][number];

export const GAME_EVENT_GROUP_NAMES = Object.keys(GAME_EVENT_GROUPS) as [
  GameEventGroup,
  ...GameEventGroup[],
];

export const gameEventGroupOf = (kind: string): GameEventGroup | null =>
  GAME_EVENT_GROUP_NAMES.find((group) =>
    (GAME_EVENT_GROUPS[group] as readonly string[]).includes(kind),
  ) ?? null;

export const GAME_EVENT_SOURCES = [
  "search",
  "page_view",
  "manual_pull",
  "import",
  "admin",
] as const;
export type GameEventSource = (typeof GAME_EVENT_SOURCES)[number];

export const AdminGameEventsQuerySchema = CursorQuerySchema.extend({
  group: z.enum(GAME_EVENT_GROUP_NAMES).optional(),
  gameId: z.coerce.number().int().positive().optional(),
});

export type AdminGameEventsQuery = z.infer<typeof AdminGameEventsQuerySchema>;

export interface AdminGameSummary extends AdminGameRef {
  slug: string;
  igdbId: number | null;
  isTrending: boolean;
  releaseDate: string | null;
  /** When IGDB's details were last written onto it. */
  syncedAt: string | null;
  logCount: number;
}

export interface AdminGameEvent {
  id: number;
  kind: string;
  group: GameEventGroup | null;
  source: string | null;
  createdAt: string;
  game: (AdminGameRef & { isTrending: boolean; igdbId: number | null }) | null;
  actorUsername: string | null;
  data: Record<string, unknown>;
}

export const AdminGameSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
});

export const AdminGameIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const AdminGamePatchSchema = z
  .object({ isTrending: z.boolean() })
  .strict();

/** IGDB has no allowance to spend, only a rate; this is for seeing that
 *  calls are getting through. */
export interface IgdbUsage {
  todayRequests: number;
  todayFailures: number;
  /** The last 30 days, oldest first, zero-filled. */
  days: { day: string; requests: number; failures: number }[];
  lastRequestAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
}

export const PULL_MAX_PAGES = 5;
/** IGDB's page size ceiling, and what each pull page asks for. */
export const PULL_PAGE_SIZE = 500;

export const AdminPullSchema = z
  .object({
    windowDays: z.union([z.literal(7), z.literal(30), z.literal(90)]),
    includeUpcoming: z.boolean().default(false),
    maxPages: z.number().int().min(1).max(PULL_MAX_PAGES),
  })
  .strict();

export type AdminPullInput = z.infer<typeof AdminPullSchema>;

export interface AdminPullResult {
  /** Each page is one IGDB request, unless it had to be retried. */
  pages: number;
  fetched: number;
  added: number;
  updated: number;
  /** IGDB had more beyond the page cap. */
  hasMore: boolean;
}

export const AdminImportSchema = z
  .object({ igdbId: z.number().int().positive() })
  .strict();

export interface AdminImportResult {
  game: AdminGameSummary;
  created: boolean;
}

// Announcements ------------------------------------------------------------------

export const ANNOUNCEMENT_TONES = [
  "info",
  "update",
  "warning",
  "celebration",
  "event",
] as const;
export type AnnouncementTone = (typeof ANNOUNCEMENT_TONES)[number];

/** What the bell's row holds without a third line; the composer counts
 *  against these, and the API holds to them. */
export const ANNOUNCEMENT_TITLE_MAX = 60;
export const ANNOUNCEMENT_BODY_MAX = 160;
/** The message as written, links' addresses and all, which the reader never
 *  sees. The table holds 400. */
export const ANNOUNCEMENT_BODY_SOURCE_MAX = 400;

/** In-app paths only. Protocol-relative ("//host") would leave the site. */
export const InAppPathSchema = z
  .string()
  .trim()
  .max(200)
  .regex(/^\/(?!\/)[^\s]*$/, "Must be a path on PlayRates, starting with /");

export const AnnouncementInputSchema = z
  .object({
    tone: z.enum(ANNOUNCEMENT_TONES),
    title: z.string().trim().min(1).max(ANNOUNCEMENT_TITLE_MAX),
    body: z
      .string()
      .trim()
      .min(1)
      .max(ANNOUNCEMENT_BODY_SOURCE_MAX)
      .refine(
        (body) => announcementBodyText(body).length <= ANNOUNCEMENT_BODY_MAX,
        `At most ${ANNOUNCEMENT_BODY_MAX} characters`,
      )
      .refine(
        (body) => announcementBodyBadLinks(body).length === 0,
        "Links go to an https:// address or a page on PlayRates",
      ),
    link: InAppPathSchema.nullable().default(null),
  })
  .strict();

export type AnnouncementInput = z.infer<typeof AnnouncementInputSchema>;

/** Whether a broadcast also goes out by email, to members with news emails
 *  on. A test sends it to the admin only. */
export const EmailChoiceSchema = z
  .object({ email: z.boolean().default(false) })
  .strict();

/** Resend's free plan, and PlayRates' own share of it. */
export const EMAIL_LIMITS = {
  /** PlayRates' own emails in any 24 hours. The rest of Resend's daily
   *  allowance is kept for account emails, which Supabase sends through
   *  the same account and which can't wait for tomorrow. */
  cap: 80,
  daily: 100,
  monthly: 3000,
  /** Contacts a broadcast can go to. */
  contacts: 1000,
} as const;

/** One UTC day of PlayRates' own emails. */
export interface EmailDay {
  day: string;
  sent: number;
  capped: number;
  failed: number;
}

/** How email is going, and how near the limits it is. */
export interface EmailStats {
  /** PlayRates' own emails in the last 24 hours, broadcasts aside. */
  last24h: { sent: number; capped: number; failed: number };
  /** Everything Resend sent in the last 24 hours, account emails too, as
   *  far as `counted` reaches. Null where Resend can't be asked. */
  resend: {
    sent: number;
    /** It sent more than were counted. */
    more: boolean;
    bounced: number;
    complained: number;
  } | null;
  /** The last 30 days, oldest first, zero-filled. */
  days: EmailDay[];
  /** Each kind sent in the last 30 days, most first. */
  kinds: { kind: string; sent: number }[];
  broadcasts: { count: number; recipients: number };
  /** Broadcast emails sent in the last 24 hours. Resend lists them with
   *  everything else, but they don't count against its daily allowance.
   *  Absent from an older API. */
  broadcastsLast24h?: number;
  newsSubscribers: number;
}

/** Where one email got to: held back or failed here, then as far along
 *  as Resend's webhook has said. */
export const EMAIL_MESSAGE_STATUSES = [
  "capped",
  "failed",
  "sent",
  "delayed",
  "delivered",
  "bounced",
  "suppressed",
  "complained",
] as const;
export type EmailMessageStatus = (typeof EMAIL_MESSAGE_STATUSES)[number];

export const EMAIL_MESSAGE_GROUPS = {
  delivered: ["delivered"],
  waiting: ["sent", "delayed"],
  problems: ["capped", "failed", "bounced", "suppressed", "complained"],
} as const satisfies Record<string, readonly EmailMessageStatus[]>;
export type EmailMessageGroup = keyof typeof EMAIL_MESSAGE_GROUPS;
export const EMAIL_MESSAGE_GROUP_NAMES = Object.keys(EMAIL_MESSAGE_GROUPS) as [
  EmailMessageGroup,
  ...EmailMessageGroup[],
];

export const AdminEmailMessagesQuerySchema = CursorQuerySchema.extend({
  group: z.enum(EMAIL_MESSAGE_GROUP_NAMES).optional(),
  userId: z.guid().optional(),
});

export type AdminEmailMessagesQuery = z.infer<
  typeof AdminEmailMessagesQuerySchema
>;

/** One email to one person. */
export interface AdminEmailMessage {
  id: number;
  kind: string;
  subject: string;
  to: string;
  /** Null when the address isn't a member's. */
  member: AdminPerson | null;
  status: EmailMessageStatus;
  /** Why it failed or bounced, in the provider's words. */
  detail: string | null;
  sentAt: string;
  /** When its status last changed. */
  updatedAt: string;
  /** One of a broadcast, whose emails always come on one page together.
   *  Absent from an older API. */
  broadcast?: boolean;
}

/** An announcement as it's sent: what it says, and whether it's emailed. */
export const SendAnnouncementSchema = AnnouncementInputSchema.extend({
  email: z.boolean().default(false),
}).strict();

export type SendAnnouncementInput = z.infer<typeof SendAnnouncementSchema>;

export const AnnouncementIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export interface Announcement {
  id: number;
  tone: AnnouncementTone;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  retractedAt: string | null;
  recipientCount: number;
  readCount: number;
  /** When it also went out by email. Null when it didn't. */
  emailedAt: string | null;
}

export interface AnnouncementSendResult {
  announcement: Announcement;
}

// Patch notes ----------------------------------------------------------------

/** One entry in the patch notes, and whether everyone has been told of it. */
export interface AdminPatchNote {
  messageId: number;
  threadId: number;
  /** The entry's first h1, which names the release. Null when it has none. */
  title: string | null;
  createdAt: string;
  editedAt: string | null;
  /** The patch notes, scrolled to this entry. */
  link: string;
  /** The announcement that told everyone, while it stands. Taking it back
   *  leaves the entry free to go out again. */
  announcement: Announcement | null;
}

export const PatchNoteIdParamSchema = z.object({
  messageId: z.coerce.number().int().positive(),
});

export const patchNotePath = (threadId: number, messageId: number): string =>
  `/community/thread/${threadId}#message-${messageId}`;

const PATCH_NOTE_PREFIX = "New patch notes: ";

/** What everyone is sent for an entry: its title in the bell, and a tap
 *  that opens the notes at that entry. */
export const patchNoteAnnouncement = (
  title: string | null,
  link: string,
): AnnouncementInput => {
  const room = ANNOUNCEMENT_TITLE_MAX - PATCH_NOTE_PREFIX.length;
  const name = title?.trim();
  return {
    tone: "update",
    title: !name
      ? "New patch notes"
      : PATCH_NOTE_PREFIX +
        (name.length > room
          ? `${name.slice(0, room - 1).trimEnd()}\u2026`
          : name),
    body: "The latest changes to PlayRates.",
    link,
  };
};

// Health -------------------------------------------------------------------------

/** The plan's limit on the database: Supabase Free's 500 MB, as it counts
 *  a megabyte. On Pro it's 8 GB, and this is the one line to change. */
export const DATABASE_LIMIT_BYTES = 500 * 1024 * 1024;

/** The shares of the limit that want the admin. */
export const DATABASE_WARN_AT = [0.8, 0.9] as const;

export interface AdminDatabaseSize {
  bytes: number;
  limit: number;
  /** One a day, oldest first. */
  days: { day: string; bytes: number }[];
  /** What it's grown by a day lately. Null until there's a week to go by. */
  perDay: number | null;
  /** When it fills up at that pace, YYYY-MM-DD. Null when it isn't growing,
   *  or not for years. */
  fullOn: string | null;
}

/** One of the biggest tables, as Health lists them. */
export interface AdminDatabaseTable {
  name: string;
  /** With its indexes. */
  bytes: number;
  indexBytes: number;
  /** The database's own estimate. */
  rows: number;
}

/** A thread nobody but its author has posted in. */
export interface AdminUnansweredThread {
  id: number;
  title: string;
  author: string;
  createdAt: string;
}

export interface AdminHealth {
  checkedAt: string;
  api: {
    ok: true;
    /** How long this server instance has been up. On serverless, since
     *  its cold start. */
    uptimeSeconds: number;
    commit: string | null;
    region: string | null;
    node: string;
  };
  database: {
    ok: boolean;
    latencyMs: number | null;
    error: string | null;
    /** How full it is. Absent from an API older than it, or while down. */
    size?: AdminDatabaseSize | null;
  };
  igdb: {
    configured: boolean;
    todayRequests: number;
    todayFailures: number;
    lastRequestAt: string | null;
    lastFailureAt: string | null;
    lastError: string | null;
  };
  errors: {
    last24h: number;
    lastAt: string | null;
  };
}

/** A scheduled job that failed. */
export interface AdminJobFailure {
  /** Its newest error's id: dismissing it hides the job until a later one. */
  id: number;
  /** "Trending games job" */
  name: string;
}

export const JobFailureIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

/** What is waiting for the admin, counted cheaply enough to sit in the
 *  admin nav. */
export interface AdminAttention {
  /** Reports still open. */
  reports: number;
  /** Feedback nobody has read. Absent from an API older than it. */
  feedback?: number;
  /** Scheduled jobs that failed in the last week and haven't been
   *  dismissed, newest first. Absent from an API older than them. */
  jobs?: AdminJobFailure[];
  /** Errors kept in the last 24 hours, failed jobs aside. */
  serverErrors: number;
  clientErrors: number;
  /** Patch notes entries posted since the newest one that went out. */
  patchNotes: number;
  /** From 1 December, a year's Wrapped not sent yet. Absent from an API
   *  older than the manual send. */
  wrapped?: AdminWrappedWaiting | null;
  /** Recent threads still waiting on a first reply, newest first. Absent
   *  from an API older than them. */
  threads?: AdminUnansweredThread[];
  /** How many there are in all, as only the latest are listed. */
  threadCount?: number;
  /** Share of the database's limit in use, once it's past the first
   *  warning. */
  databaseFull?: number | null;
}

/** The overview's few figures from the views that have no other request
 *  there: none of them moves with the period. */
export interface AdminGlance {
  /** PlayRates' own emails in the last 24 hours. */
  emails: EmailStats["last24h"];
  /** The newest announcement still standing. */
  announcement: Pick<
    Announcement,
    "title" | "createdAt" | "recipientCount" | "readCount"
  > | null;
  /** The year's Wrapped, from 1 December until its window closes. */
  wrapped: {
    year: number;
    open: boolean;
    published: boolean;
    /** How many have opened their own. */
    opened: number;
  } | null;
}

/** Of those a window has closed for, how many came back in it. */
export interface AdminReturn {
  of: number;
  back: number;
}

/** One signup week (its Monday) and how it went. */
export interface AdminCohortWeek {
  week: string;
  signedUp: number;
  onboarded: number;
  /** Logged three games in their first 24 hours. */
  loggedThree: number;
  /** Visited again 7 to 13 days after joining. */
  backWeek: AdminReturn;
  /** Visited again 30 to 36 days after joining. */
  backMonth: AdminReturn;
}

export interface AdminCohorts {
  /** Newest first. */
  weeks: AdminCohortWeek[];
  /** Everyone who joined through an invite in those weeks. */
  referrals: {
    joined: number;
    onboarded: number;
    /** Five games played, as the Recruiter badge counts it. */
    gotGoing: number;
    backWeek: AdminReturn;
  };
}

/** How a period's signups got on. Coming back is any visit that many days
 *  after joining or later, counted once that day has passed for them. */
export interface AdminStayingFigures {
  joined: number;
  onboarded: number;
  /** Logged three games in their first 24 hours. */
  loggedThree: number;
  backWeek: AdminReturn;
  backMonth: AdminReturn;
}

/** One day after joining, on the "still coming back" curve. */
export interface AdminReturnPoint {
  day: number;
  everyone: AdminReturn;
  invited: AdminReturn;
}

export interface AdminStaying {
  range: AdminRange;
  current: AdminStayingFigures;
  /** The equal-length period before, to compare with. */
  previous: AdminStayingFigures;
  /** Of those who joined in the period, the ones who came through an
   *  invite. */
  invited: { joined: number; backWeek: AdminReturn };
  /** Day 1 onward. A day nobody has reached yet has nothing due. */
  curve: AdminReturnPoint[];
}

export interface ServerErrorEntry {
  id: number;
  status: number;
  code: string;
  method: string;
  path: string;
  message: string;
  requestId: string | null;
  userId: string | null;
  username: string | null;
  stack: string | null;
  createdAt: string;
}
