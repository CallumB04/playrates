import { z } from "zod";
import type { NotificationKind } from "./notification.js";

/**
 * The emails PlayRates sends that a member can turn off, one switch each.
 * Account emails (confirming an address, a password reset, security notices)
 * aren't here: those always send. Each starts as `defaultOn` says.
 */
export const EMAIL_CATEGORIES = [
  {
    key: "friend_requests",
    label: "Friend requests",
    description: "When someone sends you a friend request, or accepts yours.",
    defaultOn: true,
  },
  {
    key: "replies",
    label: "Replies to you",
    description:
      "When someone replies to one of your messages in the community.",
    defaultOn: true,
  },
  {
    key: "milestones",
    label: "Reactions and loves",
    description:
      "When a message, review, list or your Gaming 25 reaches 5, 10, 20 and on.",
    defaultOn: true,
  },
  {
    key: "gifts_invites",
    label: "Gifts and invites",
    description:
      "When a friend sends you a gift, or someone you invited joins or gets going.",
    defaultOn: true,
  },
  {
    key: "wishlist_releases",
    label: "Wishlist release days",
    description: "On the day a game on your wishlist comes out.",
    defaultOn: true,
  },
  {
    key: "reminders",
    label: "Streak reminders",
    description: "When your streak needs something before the week ends.",
    // Asked for, not assumed: a nudge nobody wanted is how people leave.
    defaultOn: false,
  },
  {
    key: "tips",
    label: "Getting started",
    description: "Four at most, in your first two weeks.",
    // Marketing, by the law's reckoning: only for those who ticked for it
    // when they signed up, which is what writes it.
    defaultOn: false,
  },
  {
    key: "digest",
    label: "Weekly digest",
    description:
      "On Sunday evenings: what your friends played, and wishlist games out that week.",
    defaultOn: true,
    // No longer sent. Still a scope, for the switches already stored, the
    // unsubscribe links in digests already sent and Settings in old tabs.
    retired: true,
  },
  {
    key: "news",
    label: "News, events and patch notes",
    description:
      "Announcements, events like awards nights, and what’s new in PlayRates. A few a month at most.",
    // Off at sign-up unless ticked there; the box writes it either way.
    defaultOn: true,
  },
] as const;

export type EmailCategory = (typeof EMAIL_CATEGORIES)[number]["key"];

/** The switches Settings offers: every category still sent. */
export const OFFERED_EMAIL_CATEGORIES = EMAIL_CATEGORIES.filter(
  (c) => !("retired" in c),
);
export const EMAIL_CATEGORY_KEYS = EMAIL_CATEGORIES.map((c) => c.key) as [
  EmailCategory,
  ...EmailCategory[],
];

/** One category, or every email that can be turned off. */
export type EmailScope = EmailCategory | "all";
export const EMAIL_SCOPES = ["all", ...EMAIL_CATEGORY_KEYS] as [
  EmailScope,
  ...EmailScope[],
];

/** Every switch, resolved: `all` off silences the rest whatever they say. */
export type EmailPrefs = Record<EmailScope, boolean>;

const DEFAULT_ON: Record<EmailScope, boolean> = {
  all: true,
  ...(Object.fromEntries(
    EMAIL_CATEGORIES.map((c) => [c.key, c.defaultOn]),
  ) as Record<EmailCategory, boolean>),
};

/** What's stored is sparse: a key not there is its category's default. */
export const resolveEmailPrefs = (
  stored: Partial<Record<string, unknown>> | null | undefined,
): EmailPrefs =>
  Object.fromEntries(
    EMAIL_SCOPES.map((scope) => {
      const value = stored?.[scope];
      return [scope, typeof value === "boolean" ? value : DEFAULT_ON[scope]];
    }),
  ) as EmailPrefs;

/** Whether an email of this category may go to someone with these prefs. */
export const emailAllowed = (prefs: EmailPrefs, category: EmailCategory) =>
  prefs.all && prefs[category];

/** The in-app notifications that also send an email, and under which switch. */
export const EMAIL_CATEGORY_OF: Partial<
  Record<NotificationKind, EmailCategory>
> = {
  friend_request: "friend_requests",
  friend_accepted: "friend_requests",
  community_reply: "replies",
  community_upvote_milestone: "milestones",
  review_upvote_milestone: "milestones",
  list_upvote_milestone: "milestones",
  gaming_25_love_milestone: "milestones",
  gift_received: "gifts_invites",
  referral_joined: "gifts_invites",
  referral_active: "gifts_invites",
  streak_at_risk: "reminders",
};

export const EmailPrefsPatchSchema = z
  .object(
    Object.fromEntries(
      EMAIL_SCOPES.map((scope) => [scope, z.boolean().optional()]),
    ) as Record<EmailScope, z.ZodOptional<z.ZodBoolean>>,
  )
  .strict();

export type EmailPrefsPatch = z.infer<typeof EmailPrefsPatchSchema>;

export const emailScopeLabel = (scope: EmailScope): string =>
  scope === "all"
    ? "PlayRates"
    : (EMAIL_CATEGORIES.find((c) => c.key === scope)?.label ?? scope);

/* ----------------------------------------------------------- unsubscribe */

/** The signed token every email's unsubscribe link carries. */
export const UnsubscribeTokenSchema = z.object({
  token: z.string().min(10).max(400),
});

export const ResubscribeSchema = z
  .object({ token: z.string().min(10).max(400) })
  .strict();

/** What an unsubscribe link is for, and whether it's on now. */
export interface UnsubscribeStatus {
  scope: EmailScope;
  label: string;
  on: boolean;
}

/** How many members a news email would reach now, for the admin's confirm. */
export interface EmailAudience {
  newsSubscribers: number;
}
