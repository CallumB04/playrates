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
    MessageSquareReply,
    ListChecks,
    MessagesSquare,
    PartyPopper,
    Sparkles,
    UserCheck,
    UserPlus,
    type LucideIcon,
} from "lucide-react";
import type { AppNotification } from "@playrates/shared";
import { ANNOUNCEMENT_PRESENTATION } from "./announcementTones";
import type { NotificationTone } from "./notificationTones";
import {
    ActorFace,
    AnnouncementContent,
    AnnouncementMark,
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
    FriendReviewContent,
    GameOutContent,
    LovedTooContent,
    UnknownContent,
    WelcomeContent,
    WrappedReadyContent,
} from "./NotificationContents";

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
        tone: "brand",
        Content: WelcomeContent,
    },
    friend_request: {
        icon: UserPlus,
        tone: "brand",
        Content: FriendRequestContent,
        Leading: ActorFace,
    },
    friend_accepted: {
        icon: UserCheck,
        tone: "brand",
        Content: FriendAcceptedContent,
        Leading: ActorFace,
    },
    community_reply: {
        icon: MessageSquareReply,
        tone: "brand",
        Content: CommunityReplyContent,
        Leading: ActorFace,
    },
    community_thread_activity: {
        icon: MessagesSquare,
        tone: "brand",
        Content: CommunityActivityContent,
        Leading: CoverLeading,
    },
    community_upvote_milestone: {
        icon: ArrowBigUp,
        tone: "brand",
        Content: MessageMilestoneContent,
    },
    review_upvote_milestone: {
        icon: ArrowBigUp,
        tone: "brand",
        Content: ReviewMilestoneContent,
        Leading: CoverLeading,
    },
    list_upvote_milestone: {
        icon: Heart,
        tone: "love",
        Content: ListMilestoneContent,
    },
    gaming_25_love_milestone: {
        icon: Heart,
        tone: "love",
        Content: Gaming25MilestoneContent,
    },
    referral_joined: {
        icon: UserPlus,
        tone: "brand",
        Content: ReferralJoinedContent,
    },
    gift_received: {
        icon: Gift,
        tone: "brand",
        Content: GiftReceivedContent,
        Leading: GiftFace,
    },
    referral_active: {
        icon: UserPlus,
        tone: "brand",
        Content: ReferralActiveContent,
        Leading: ReferralFace,
    },
    streak_at_risk: {
        icon: Flame,
        tone: "accent",
        Content: StreakAtRiskContent,
    },
    task_nearly_done: {
        icon: ListChecks,
        tone: "brand",
        Content: TaskNearlyDoneContent,
    },
    tasks_ending: {
        icon: ListChecks,
        tone: "brand",
        Content: TasksEndingContent,
    },
    gaming_25_nudge: {
        icon: Grid3x3,
        tone: "brand",
        Content: Gaming25NudgeContent,
    },
    feedback_ask: {
        icon: MessageSquareHeart,
        tone: "brand",
        Content: FeedbackAskContent,
    },
    loved_too: {
        icon: Heart,
        tone: "love",
        Content: LovedTooContent,
        Leading: CoverLeading,
    },
    first_steps: {
        icon: Gamepad2,
        tone: "brand",
        Content: FirstStepsContent,
        Leading: FirstStepsLeading,
    },
    friend_review: {
        icon: MessageSquareReply,
        tone: "brand",
        Content: FriendReviewContent,
        Leading: ActorFace,
    },
    game_out: {
        icon: Gamepad2,
        tone: "brand",
        Content: GameOutContent,
        Leading: CoverLeading,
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
    unknown: {
        icon: Bell,
        tone: "neutral",
        Content: UnknownContent,
    },
};
