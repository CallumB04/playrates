import {
    badgeDef,
    giveawayReminderTitle,
    pounds,
    METAL_NAMES,
    type AppNotification,
    type BadgeEarnedNotification,
    type CommunityReplyNotification,
    type GiveawayReminder,
    type Metal,
    type ReplyReason,
} from "@playrates/shared";
import { BRAND_NAME } from "../../constants/brand";
import { formatCount, formatMessageCount, plural } from "../../lib/format";
import { itemName } from "../shop/shopItems";
import { firstStepCopy } from "./firstSteps";
import { namesOf } from "./notificationSections";

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long" });

/** The words between a reply's author and its thread, by why it reached
 *  you. Before there were reasons, every one was an answer to you. */
export const replyPhrase = (reason: ReplyReason = "reply"): string =>
    reason === "thread"
        ? "replied in your thread"
        : reason === "conversation"
          ? "also replied in"
          : reason === "following"
            ? "replied in"
            : "replied to you in";

/** What a reply's line ends on. Hidden, "a thread about an adult game"
 *  says no more than "your thread" already has. */
export const replyTarget = (n: CommunityReplyNotification): string =>
    n.hidden && n.reason === "thread" ? "" : ` ${n.threadTitle}`;

/** The first line of a reminder that tasks are about to end. */
export const tasksEndingLine = (period: "week" | "month"): string =>
    `1 day left to complete your ${period === "week" ? "weekly" : "monthly"} tasks`;

/** "Finisher, Silver", or only its name for a badge with the one metal. */
export const badgeName = (
    n: Pick<BadgeEarnedNotification, "badge" | "metal">
): string => {
    const badge = badgeDef(n.badge);
    if (!badge) return "a badge";
    return badge.tiers.length > 1
        ? `${badge.name}, ${METAL_NAMES[n.metal as Metal]}`
        : badge.name;
};

export const GAMING_25_NUDGE = "Time to update your Gaming 25?";

export const FEEDBACK_ASK = `How are you finding ${BRAND_NAME}?`;

const one = (n: AppNotification): string => {
    switch (n.kind) {
        case "welcome":
            return `Welcome to ${BRAND_NAME}`;
        case "friend_request":
            return `${n.actor.username} sent you a friend request`;
        case "friend_accepted":
            return `${n.actor.username} accepted your friend request`;
        case "community_reply":
            return `${n.actor.username} ${replyPhrase(n.reason)}${replyTarget(n)}`;
        case "community_thread_activity":
            return n.following
                ? `${formatMessageCount(n.count)} new ${plural(n.count, "reply", "replies")} in ${n.threadTitle}`
                : `${formatMessageCount(n.count)} new ${plural(n.count, "message")} in your thread`;
        case "community_upvote_milestone":
            return `${formatCount(n.milestone)} reactions on your message in ${n.threadTitle}`;
        case "review_upvote_milestone":
            return `${formatCount(n.milestone)} reactions on your review of ${n.gameTitle}`;
        case "list_upvote_milestone":
            return `${formatCount(n.milestone)} loves on your list ${n.listName}`;
        case "gaming_25_love_milestone":
            return `${formatCount(n.milestone)} loves on your Gaming 25`;
        case "referral_joined":
            return `${n.username} joined from your invite`;
        case "referral_active":
            return `${n.username} got going from your invite`;
        case "gift_received":
            return `${n.username} gifted you ${itemName(n.item)}`;
        case "streak_at_risk":
            return `Your ${formatCount(n.weeks)} week streak needs something by ${WEEKDAY.format(new Date(n.endsAt))}`;
        case "task_nearly_done":
            return `Nearly there: ${n.label}`;
        case "tasks_ending":
            return tasksEndingLine(n.period);
        case "gaming_25_nudge":
            return GAMING_25_NUDGE;
        case "feedback_ask":
            return FEEDBACK_ASK;
        case "first_steps":
            return firstStepCopy(n.step).title;
        case "game_out":
            return `${n.gameTitle} is out today`;
        case "badge_earned":
            return `New badge: ${badgeName(n)}`;
        case "announcement":
            return n.title;
        case "wrapped_ready":
            return `PlayRates Wrapped ${n.year} is ready`;
        case "giveaway_started":
            return `You have a free ticket in our ${n.name}`;
        case "giveaway_friends":
            return `+${formatCount(n.count)} giveaway ${plural(n.count, "ticket")}`;
        case "giveaway_ending":
            return giveawayReminderTitle(n.days as GiveawayReminder);
        case "giveaway_results":
            return "The giveaway winners are in";
        case "giveaway_won":
            return `You won a ${pounds(n.prize === "draw" ? n.drawPrize : n.invitePrize)} Steam gift card`;
        case "unknown":
            return "New notification";
    }
};

/**
 * A row's first line as plain words, the way the bell says it: for the
 * toast that names what was just cleared.
 */
export const summaryOf = (items: AppNotification[]): string => {
    const first = items[0]!;
    if (items.length > 1 && first.kind === "friend_accepted") {
        return `${namesOf(items.map((n) => ("actor" in n && n.actor ? n.actor.username : "")))} accepted your friend requests`;
    }
    if (items.length > 1 && first.kind === "community_reply") {
        const names = [
            ...new Set(
                items.map((n) =>
                    "actor" in n && n.actor ? n.actor.username : ""
                )
            ),
        ];
        return `${namesOf(names)} ${replyPhrase(first.reason)}${replyTarget(first)}`;
    }
    if (items.length > 1 && first.kind === "badge_earned") {
        return `${items.length} new badges`;
    }
    return one(first);
};
