import { type ComponentType } from "react";
import {
    ArrowBigUp,
    Bell,
    Flame,
    Gamepad2,
    Gift,
    Grid3x3,
    Heart,
    MessageSquareHeart,
    MessageSquare,
    ListChecks,
    Medal,
    MessagesSquare,
    PartyPopper,
    Sparkles,
    Ticket,
    Trophy,
    UserCheck,
    UserPlus,
    type LucideIcon,
} from "lucide-react";
import type { AppNotification } from "@playrates/shared";
import { ANNOUNCEMENT_PRESENTATION } from "./announcementTones";
import type { NotificationTone } from "./notificationTones";
import {
    AcceptedFace,
    ActorFace,
    AnnouncementContent,
    AnnouncementMark,
    BadgeEarnedContent,
    BadgeLeading,
    CommunityActivityContent,
    CommunityReplyContent,
    CoverLeading,
    FriendAcceptedContent,
    FriendRequestContent,
    Gaming25MilestoneContent,
    Gaming25NudgeContent,
    GiftFace,
    GiftReceivedContent,
    ListMilestoneContent,
    MessageMilestoneContent,
    ReplyFace,
    ReferralActiveContent,
    ReferralFace,
    ReferralJoinedContent,
    ReviewMilestoneContent,
    StreakAtRiskContent,
    TaskNearlyDoneContent,
    TasksEndingContent,
    FeedbackAskContent,
    FirstStepsContent,
    FirstStepsLeading,
    GameOutContent,
    UnknownContent,
    WelcomeContent,
    WrappedReadyContent,
} from "./NotificationContents";
import { GiveawayContent } from "./GiveawayContents";

export interface ContentProps<T extends AppNotification> {
    notification: T;
    /** Rows link away, and the menu has to close behind them. */
    onNavigate: () => void;
}

interface Renderer<T extends AppNotification> {
    /** The mark, where the kind has nobody to show an avatar for. */
    icon: LucideIcon;
    tone: NotificationTone;
    Content: ComponentType<ContentProps<T>>;
    /** Replaces the icon chip — an actor's face beats a glyph. */
    Leading?: ComponentType<{ notification: T }>;
}

/**
 * One entry per kind. The mapped type is the point: adding a kind to the
 * shared union will not compile until it has a renderer here, so the menu can
 * never quietly grow a row it does not know how to draw.
 */
export const NOTIFICATION_RENDERERS: {
    [K in AppNotification["kind"]]: Renderer<
        Extract<AppNotification, { kind: K }>
    >;
} = {
    welcome: {
        icon: PartyPopper,
        tone: "purple",
        Content: WelcomeContent,
    },
    friend_request: {
        icon: UserPlus,
        tone: "green",
        Content: FriendRequestContent,
        Leading: ActorFace,
    },
    friend_accepted: {
        icon: UserCheck,
        tone: "green",
        Content: FriendAcceptedContent,
        Leading: AcceptedFace,
    },
    community_reply: {
        icon: MessageSquare,
        tone: "blue",
        Content: CommunityReplyContent,
        Leading: ReplyFace,
    },
    community_thread_activity: {
        icon: MessagesSquare,
        tone: "blue",
        Content: CommunityActivityContent,
        Leading: CoverLeading,
    },
    community_upvote_milestone: {
        icon: ArrowBigUp,
        tone: "purple",
        Content: MessageMilestoneContent,
    },
    review_upvote_milestone: {
        icon: ArrowBigUp,
        tone: "purple",
        Content: ReviewMilestoneContent,
        Leading: CoverLeading,
    },
    list_upvote_milestone: {
        icon: Heart,
        tone: "red",
        Content: ListMilestoneContent,
    },
    gaming_25_love_milestone: {
        icon: Heart,
        tone: "red",
        Content: Gaming25MilestoneContent,
    },
    referral_joined: {
        icon: UserPlus,
        tone: "green",
        Content: ReferralJoinedContent,
        Leading: ReferralFace,
    },
    gift_received: {
        icon: Gift,
        tone: "purple",
        Content: GiftReceivedContent,
        Leading: GiftFace,
    },
    referral_active: {
        icon: UserPlus,
        tone: "green",
        Content: ReferralActiveContent,
        Leading: ReferralFace,
    },
    streak_at_risk: {
        icon: Flame,
        tone: "orange",
        Content: StreakAtRiskContent,
    },
    task_nearly_done: {
        icon: ListChecks,
        tone: "gold",
        Content: TaskNearlyDoneContent,
    },
    tasks_ending: {
        icon: ListChecks,
        tone: "gold",
        Content: TasksEndingContent,
    },
    gaming_25_nudge: {
        icon: Grid3x3,
        tone: "purple",
        Content: Gaming25NudgeContent,
    },
    feedback_ask: {
        icon: MessageSquareHeart,
        tone: "pink",
        Content: FeedbackAskContent,
    },
    first_steps: {
        icon: Gamepad2,
        tone: "orange",
        Content: FirstStepsContent,
        Leading: FirstStepsLeading,
    },
    game_out: {
        icon: Gamepad2,
        tone: "pink",
        Content: GameOutContent,
        Leading: CoverLeading,
    },
    badge_earned: {
        icon: Medal,
        tone: "gold",
        Content: BadgeEarnedContent,
        Leading: BadgeLeading,
    },
    announcement: {
        icon: ANNOUNCEMENT_PRESENTATION.update.icon,
        tone: ANNOUNCEMENT_PRESENTATION.update.tone,
        Content: AnnouncementContent,
        Leading: AnnouncementMark,
    },
    wrapped_ready: {
        icon: Sparkles,
        tone: "gold",
        Content: WrappedReadyContent,
    },
    giveaway_started: {
        icon: Ticket,
        tone: "gold",
        Content: GiveawayContent,
    },
    giveaway_friends: {
        icon: Ticket,
        tone: "gold",
        Content: GiveawayContent,
    },
    giveaway_ending: {
        icon: Ticket,
        tone: "gold",
        Content: GiveawayContent,
    },
    giveaway_results: {
        icon: Trophy,
        tone: "gold",
        Content: GiveawayContent,
    },
    giveaway_won: {
        icon: Trophy,
        tone: "gold",
        Content: GiveawayContent,
    },
    unknown: {
        icon: Bell,
        tone: "neutral",
        Content: UnknownContent,
    },
};

/** A kind the API knows and this tab doesn't yet falls back to a plain row. */
export const rendererFor = (kind: string): Renderer<AppNotification> =>
    (NOTIFICATION_RENDERERS[kind as AppNotification["kind"]] ??
        NOTIFICATION_RENDERERS.unknown) as Renderer<AppNotification>;
