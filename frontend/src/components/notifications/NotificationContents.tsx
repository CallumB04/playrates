import { useContext, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
    Bookmark,
    ChevronRight,
    Dices,
    Gamepad2,
    Gift,
    Heart,
    ListChecks,
    ListOrdered,
    Medal,
    MessageSquare,
    Search,
    Sparkles,
    Star,
    UserCheck,
    UserPlus,
    Users,
    type LucideIcon,
} from "lucide-react";
import type {
    AnnouncementNotification,
    CommunityReplyNotification,
    CommunityThreadActivityNotification,
    CommunityUpvoteMilestoneNotification,
    ReviewUpvoteMilestoneNotification,
    ListUpvoteMilestoneNotification,
    Gaming25LoveMilestoneNotification,
    Gaming25NudgeNotification,
    ReferralJoinedNotification,
    ReferralActiveNotification,
    StreakAtRiskNotification,
    TaskNearlyDoneNotification,
    TasksEndingNotification,
    FeedbackAskNotification,
    GiftReceivedNotification,
    FriendAcceptedNotification,
    FriendRequestNotification,
    FriendUser,
    WelcomeNotification,
    WrappedReadyNotification,
    FirstStepsNotification,
    GameOutNotification,
    BadgeEarnedNotification,
} from "@playrates/shared";
import {
    badgeDef,
    badgeText,
    wrappedPath,
    type FirstStep,
    type Metal,
} from "@playrates/shared";
import { BRAND_NAME, DISCORD_INVITE_URL } from "../../constants/brand";
import ProfilePicture from "../ProfilePicture";
import DiscordMark from "../DiscordMark";
import { buttonClass } from "../ui/buttonClass";
import { OpenInvite } from "./openInvite";
import RowTitle from "./RowTitle";
import { BODY, useOpen } from "./contentParts";
import { useAuth } from "../../contexts/AuthContext";
import { giftPath, itemName } from "../shop/shopItems";
import BadgeMedal from "../progress/BadgeMedal";
import { TokenCoin } from "../progress/TokenAmount";
import { openFeedback } from "../../lib/feedbackBox";
import { questPath } from "../../lib/questPath";
import { LogFlowContext } from "../gamelog/useLogFlow";
import GameCover from "../game/GameCover";
import { HiddenCover } from "../game/HiddenGame";
import { threadPath } from "../community/paths";
import { gaming25Path, profilePath } from "../../lib/profilePaths";
import {
    formatCount,
    formatCountOf,
    formatMessageCount,
    plural,
} from "../../lib/format";
import { friendRequestState } from "./friendRequestState";
import { firstStepCopy } from "./firstSteps";
import IconMark, { MarkedFace } from "./IconMark";
import type { NotificationTone } from "./notificationTones";
import AnnouncementBody from "./AnnouncementBody";
import ShowMoreToggle from "../ui/ShowMoreToggle";
import { useClamped } from "../../hooks/useClamped";
import { cn } from "../../lib/cn";
import { announcementLook } from "./announcementTones";
import type { ContentProps } from "./registry";
import {
    badgeName,
    FEEDBACK_ASK,
    GAMING_25_NUDGE,
    replyPhrase,
    replyTarget,
    tasksEndingLine,
} from "./notificationSummary";

/** What to do about it, as words: a real button is only for an answer. */
const NEXT =
    "relative mt-1.5 inline-flex cursor-pointer items-center gap-0.5 rounded-xs text-body-sm font-semibold text-brand-text before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] hover:underline focus-visible:outline-2 focus-visible:outline-brand";

const Next = ({
    to,
    onClick,
    children,
}: {
    /** None for something that opens over the page. */
    to?: string | null;
    onClick: () => void;
    children: string;
}) => {
    const words = (
        <>
            {children}
            <ChevronRight size={15} aria-hidden />
        </>
    );
    return to ? (
        <Link to={to} onClick={onClick} className={NEXT}>
            {words}
        </Link>
    ) : (
        <button type="button" onClick={onClick} className={NEXT}>
            {words}
        </button>
    );
};

/** The row's link, or none for one about an adult game the reader hasn't
 *  chosen to see: the page it would open is missing to them. */
export const RowLink = ({
    hidden,
    to,
    onClick,
    children,
}: {
    hidden?: boolean;
    to: string;
    onClick: () => void;
    children: ReactNode;
}) =>
    hidden ? (
        <div>
            {children}
            <p className={`${BODY} text-content-muted`}>
                Hidden by your settings.
            </p>
        </div>
    ) : (
        <Link to={to} onClick={onClick} className="group block">
            {children}
        </Link>
    );

/** What the site is for, and the two places people are. */
export const WelcomeContent = ({
    onNavigate,
}: ContentProps<WelcomeNotification>) => {
    const invite = useContext(OpenInvite);
    const link = "text-brand-text underline-offset-2 hover:underline";
    const button = buttonClass(
        "secondary",
        "min-h-10 gap-1.5 px-1 whitespace-nowrap",
        "sm"
    );
    return (
        <>
            <RowTitle>Welcome to {BRAND_NAME}</RowTitle>
            <p className={BODY}>
                Log and rate your{" "}
                <Link to="/library" onClick={onNavigate} className={link}>
                    games
                </Link>
                , sort out your backlog, and see what the{" "}
                <Link to="/community" onClick={onNavigate} className={link}>
                    community
                </Link>{" "}
                is playing.
            </p>
            <div className="mt-3 grid gap-2 min-[350px]:grid-cols-2">
                <a
                    href={DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={onNavigate}
                    className={button}
                >
                    <DiscordMark className="size-4" />
                    Join our Discord
                </a>
                <button type="button" onClick={invite} className={button}>
                    <UserPlus size={15} aria-hidden className="shrink-0" />
                    Invite your friends
                </button>
            </div>
        </>
    );
};

/** What became of a request, once it's answered. One still waiting is a card
 *  of its own: see FriendRequestCard. */
export const FriendRequestContent = ({
    notification,
    onNavigate,
}: ContentProps<FriendRequestNotification>) => {
    const state = friendRequestState(notification.relation);
    return (
        <>
            <RowTitle>
                <ActorLink actor={notification.actor} onNavigate={onNavigate} />{" "}
                <span className="font-normal text-content-secondary">
                    sent you a friend request
                </span>
            </RowTitle>
            {!state.actionable && <p className={BODY}>{state.note}</p>}
        </>
    );
};

export const ActorLink = ({
    actor,
    onNavigate,
}: {
    actor: FriendUser;
    onNavigate: () => void;
}) => (
    <Link
        to={`/user/${actor.username}`}
        onClick={onNavigate}
        className="underline-offset-2 hover:underline"
    >
        {actor.username}
    </Link>
);

export const FriendAcceptedContent = ({
    notification,
    onNavigate,
}: ContentProps<FriendAcceptedNotification>) => (
    <RowTitle>
        <ActorLink actor={notification.actor} onNavigate={onNavigate} />{" "}
        <span className="font-normal text-content-secondary">
            accepted your friend request
        </span>
    </RowTitle>
);

/** Whoever the notification is about, where it is about someone. */
export const ActorFace = ({
    notification,
}: {
    notification: { actor: FriendUser };
}) => (
    <ProfilePicture
        variant="friendRow"
        username={notification.actor.username}
        file={notification.actor.avatarUrl ?? ""}
        accent={notification.actor.accent}
        link={false}
    />
);

/** Corner marks say what someone's face is there for. */
export const AcceptedFace = (props: {
    notification: FriendAcceptedNotification;
}) => (
    <MarkedFace icon={UserCheck} tone="green">
        <ActorFace {...props} />
    </MarkedFace>
);

export const ReplyFace = (props: {
    notification: CommunityReplyNotification;
}) => (
    <MarkedFace icon={MessageSquare} tone="blue">
        <ActorFace {...props} />
    </MarkedFace>
);

/** The sender's face, or the gift itself once their account is gone. */
export const GiftFace = ({
    notification: { actor },
}: {
    notification: GiftReceivedNotification;
}) =>
    actor ? (
        <MarkedFace icon={Gift} tone="purple">
            <ActorFace notification={{ actor }} />
        </MarkedFace>
    ) : (
        <IconMark icon={Gift} tone="purple" />
    );

/** Opening a community notification is reading it. */
export const CommunityReplyContent = ({
    notification,
    onNavigate,
}: ContentProps<CommunityReplyNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <RowLink
            hidden={notification.hidden}
            to={`${threadPath(notification.threadId)}#message-${notification.messageId}`}
            onClick={open}
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {notification.actor.username}
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    {replyPhrase(notification.reason)}
                </span>
                {replyTarget(notification)}
            </RowTitle>
            {notification.excerpt && (
                <p className={`${BODY} line-clamp-2`}>
                    “{notification.excerpt}”
                </p>
            )}
        </RowLink>
    );
};

export const CommunityActivityContent = ({
    notification,
    onNavigate,
}: ContentProps<CommunityThreadActivityNotification>) => {
    const open = useOpen(notification, onNavigate);
    const { count } = notification;
    return (
        <RowLink
            hidden={notification.hidden}
            to={threadPath(notification.threadId)}
            onClick={open}
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {formatMessageCount(count)} new{" "}
                    {notification.following
                        ? plural(count, "reply", "replies")
                        : plural(count, "message")}
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    {notification.following
                        ? "in a thread you follow"
                        : "in your thread"}
                </span>
            </RowTitle>
            {!notification.hidden && (
                <p className={`${BODY} line-clamp-2`}>
                    {notification.threadTitle}
                </p>
            )}
        </RowLink>
    );
};

/** The tone picks the mark, so it cannot be the registry's one static icon. */
export const AnnouncementMark = ({
    notification,
}: {
    notification: AnnouncementNotification;
}) => {
    const { icon, tone } = announcementLook(notification);
    return <IconMark icon={icon} tone={tone} />;
};

export const AnnouncementContent = ({
    notification,
    onNavigate,
}: ContentProps<AnnouncementNotification>) => {
    const open = useOpen(notification, onNavigate);
    const [expanded, setExpanded] = useState(false);
    const titleRef = useRef<HTMLParagraphElement>(null);
    const bodyRef = useRef<HTMLParagraphElement>(null);
    const titleClipped = useClamped(titleRef, notification.title);
    const bodyClipped = useClamped(bodyRef, notification.body);

    const title = (
        <span className="group-hover:underline">{notification.title}</span>
    );

    // The message can hold links of its own, and a link can't sit inside
    // another, so the title's link is stretched over the block instead.
    return (
        <div className="group relative">
            <RowTitle
                ref={titleRef}
                className={cn("break-words", !expanded && "line-clamp-2")}
            >
                {notification.isTest && (
                    <span className="mr-1.5 rounded-sm bg-surface-sunken px-1 py-px align-[1px] text-label-sm font-medium text-content-muted">
                        Test
                    </span>
                )}
                {notification.link ? (
                    <Link
                        to={notification.link}
                        onClick={open}
                        className="after:absolute after:inset-0 after:content-['']"
                    >
                        {title}
                    </Link>
                ) : (
                    notification.title
                )}
            </RowTitle>
            <p
                ref={bodyRef}
                className={cn(BODY, "break-words", !expanded && "line-clamp-3")}
            >
                <AnnouncementBody body={notification.body} onNavigate={open} />
            </p>
            {/* Nothing else holds the rest of an announcement, so a narrow
                bell has to be able to show all of it. */}
            {(titleClipped || bodyClipped || expanded) && (
                <ShowMoreToggle
                    open={expanded}
                    onToggle={() => setExpanded((v) => !v)}
                    className="relative z-10"
                />
            )}
        </div>
    );
};

const Upvotes = ({ count }: { count: number }) => (
    <span className="group-hover:underline">
        {formatCount(count)} reactions
    </span>
);

export const MessageMilestoneContent = ({
    notification,
    onNavigate,
}: ContentProps<CommunityUpvoteMilestoneNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <RowLink
            hidden={notification.hidden}
            to={`${threadPath(notification.threadId)}#message-${notification.messageId}`}
            onClick={open}
        >
            <RowTitle>
                <Upvotes count={notification.milestone} />{" "}
                <span className="font-normal text-content-secondary">
                    on your message in
                </span>{" "}
                {notification.threadTitle}
            </RowTitle>
            {notification.excerpt && (
                <p className={`${BODY} line-clamp-2`}>
                    “{notification.excerpt}”
                </p>
            )}
        </RowLink>
    );
};

export const ReviewMilestoneContent = ({
    notification,
    onNavigate,
}: ContentProps<ReviewUpvoteMilestoneNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <RowLink
            hidden={notification.hidden}
            to={`/game/${notification.gameId}#review-${notification.reviewId}`}
            onClick={open}
        >
            <RowTitle>
                <Upvotes count={notification.milestone} />{" "}
                <span className="font-normal text-content-secondary">
                    on your review of
                </span>{" "}
                {notification.gameTitle}
            </RowTitle>
        </RowLink>
    );
};

export const ListMilestoneContent = ({
    notification,
    onNavigate,
}: ContentProps<ListUpvoteMilestoneNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <Link
            to={`/user/${notification.username}/lists/${notification.listId}`}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {formatCount(notification.milestone)} loves
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    on your list
                </span>{" "}
                {notification.listName}
            </RowTitle>
        </Link>
    );
};

export const Gaming25MilestoneContent = ({
    notification,
    onNavigate,
}: ContentProps<Gaming25LoveMilestoneNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <Link
            to={gaming25Path(notification.username)}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {formatCount(notification.milestone)} loves
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    on your
                </span>{" "}
                Gaming 25
            </RowTitle>
        </Link>
    );
};

export const ReferralJoinedContent = ({
    notification,
    onNavigate,
}: ContentProps<ReferralJoinedNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <Link
            to={`/user/${notification.username}`}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {notification.username}
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    joined from your invite
                </span>
            </RowTitle>
        </Link>
    );
};

export const GiftReceivedContent = ({
    notification,
    onNavigate,
}: ContentProps<GiftReceivedNotification>) => {
    const open = useOpen(notification, onNavigate);
    const { user } = useAuth();
    return (
        <Link
            to={user ? giftPath(notification.item, user.username) : "/shop"}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {notification.username}
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    gifted you {itemName(notification.item)}
                </span>
            </RowTitle>
        </Link>
    );
};

/** The rest of the week or month, as a day: "ends Sunday". */
const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long" });

/** XP and tokens as the rest of the site says them, the coin for tokens. */
const Reward = ({ xp, tokens }: { xp: number; tokens: number }) => (
    <span className="inline-flex items-center gap-1 font-mono text-label-sm font-semibold text-content tabular-nums">
        <span className="text-accent-content">+{formatCount(xp)} XP</span>
        {tokens > 0 && (
            <>
                <span aria-hidden> · </span>+{formatCount(tokens)}
                <TokenCoin className="size-3.5" />
                <span className="sr-only">tokens</span>
            </>
        )}
    </span>
);

export const ReferralFace = ({
    notification: { actor },
}: {
    notification: ReferralActiveNotification | ReferralJoinedNotification;
}) =>
    actor ? (
        <MarkedFace icon={UserPlus} tone="green">
            <ActorFace notification={{ actor }} />
        </MarkedFace>
    ) : (
        <IconMark icon={UserPlus} tone="green" />
    );

export const ReferralActiveContent = ({
    notification,
    onNavigate,
}: ContentProps<ReferralActiveNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <Link
            to={`/user/${notification.username}`}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {notification.username}
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    got going from your invite
                </span>
            </RowTitle>
            <p className="mt-1.5">
                <Reward xp={notification.xp} tokens={notification.tokens} />
            </p>
        </Link>
    );
};

export const StreakAtRiskContent = ({
    notification,
    onNavigate,
}: ContentProps<StreakAtRiskNotification>) => {
    const open = useOpen(notification, onNavigate);
    const day = WEEKDAY.format(new Date(notification.endsAt));
    return (
        <Link to="/progress#streak" onClick={open} className="group block">
            <RowTitle>
                <span className="group-hover:underline">
                    Your {formatCount(notification.weeks)} week streak
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    needs something by {day}
                </span>
            </RowTitle>
            <p className={BODY}>
                {notification.shield
                    ? "If not, a shield will keep it going."
                    : "Log, rate, review or post anything to keep it."}
            </p>
        </Link>
    );
};

export const TaskNearlyDoneContent = ({
    notification,
    onNavigate,
}: ContentProps<TaskNearlyDoneNotification>) => {
    const open = useOpen(notification, onNavigate);
    const { user } = useAuth();
    const day = WEEKDAY.format(new Date(notification.endsAt));
    return (
        <Link
            to={
                (user && questPath(notification.quest, user.username)) ??
                "/progress"
            }
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="font-normal text-content-secondary">
                    Nearly there:
                </span>{" "}
                <span className="group-hover:underline">
                    {notification.label}
                </span>
            </RowTitle>
            <p className={BODY}>
                {formatCount(notification.count)} of{" "}
                {formatCount(notification.target)}, ends {day}.
            </p>
            <p className="mt-1.5">
                <Reward xp={notification.xp} tokens={notification.tokens} />
            </p>
        </Link>
    );
};

export const TasksEndingContent = ({
    notification,
    onNavigate,
}: ContentProps<TasksEndingNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <Link to="/progress" onClick={open} className="group block">
            <RowTitle className="group-hover:underline">
                {tasksEndingLine(notification.period)}
            </RowTitle>
            <p className={BODY}>
                {formatCount(notification.done)} of{" "}
                {formatCount(notification.total)} done.
            </p>
        </Link>
    );
};

export const Gaming25NudgeContent = ({
    notification,
    onNavigate,
}: ContentProps<Gaming25NudgeNotification>) => {
    const open = useOpen(notification, onNavigate);
    const { user } = useAuth();
    return (
        <>
            <RowTitle>{GAMING_25_NUDGE}</RowTitle>
            <p className={BODY}>
                You’ve played {formatCountOf(notification.games, "game")} since
                you last changed it.
            </p>
            <Next to={user ? gaming25Path(user.username) : "/"} onClick={open}>
                Open your Gaming 25
            </Next>
        </>
    );
};

export const FeedbackAskContent = ({
    notification,
    onNavigate,
}: ContentProps<FeedbackAskNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <>
            <RowTitle>{FEEDBACK_ASK}</RowTitle>
            <p className={BODY}>
                We’d love to know what you think, good or bad.
            </p>
            <Next
                onClick={() => {
                    open();
                    openFeedback();
                }}
            >
                Send feedback
            </Next>
        </>
    );
};

export const GameOutContent = ({
    notification,
    onNavigate,
}: ContentProps<GameOutNotification>) => (
    <RowLink
        to={`/game/${notification.gameId}`}
        onClick={useOpen(notification, onNavigate)}
    >
        <RowTitle>
            {notification.gameTitle}{" "}
            <span className="font-normal text-content-secondary">
                is out today
            </span>
        </RowTitle>
        <p className={BODY}>
            {notification.finished
                ? `You finished ${notification.finished}.`
                : "It’s on your wishlist."}
        </p>
    </RowLink>
);

const STEP_MARKS: Record<
    FirstStep["about"],
    { icon: LucideIcon; tone: NotificationTone }
> = {
    rate: { icon: Star, tone: "gold" },
    log: { icon: Gamepad2, tone: "orange" },
    backlog: { icon: Bookmark, tone: "teal" },
    spin: { icon: Dices, tone: "teal" },
    find: { icon: Search, tone: "blue" },
    wishlist: { icon: Heart, tone: "pink" },
    review: { icon: MessageSquare, tone: "blue" },
    favourites: { icon: Heart, tone: "red" },
    friends: { icon: Users, tone: "green" },
    look: { icon: Sparkles, tone: "purple" },
    lists: { icon: ListOrdered, tone: "blue" },
    tasks: { icon: ListChecks, tone: "gold" },
};

/** The game's cover, for one about a game. */
export const FirstStepsLeading = ({
    notification: { step },
}: {
    notification: FirstStepsNotification;
}) =>
    "gameId" in step ? (
        <CoverLeading notification={step} />
    ) : (
        <IconMark {...STEP_MARKS[step.about]} />
    );

export const FirstStepsContent = ({
    notification,
    onNavigate,
}: ContentProps<FirstStepsNotification>) => {
    const { step } = notification;
    const open = useOpen(notification, onNavigate);
    const flow = useContext(LogFlowContext);
    const { title, body, label, to } = firstStepCopy(step);
    return (
        <>
            <RowTitle className="text-balance">{title}</RowTitle>
            {body && <p className={BODY}>{body}</p>}
            <Next
                to={to}
                onClick={() => {
                    open();
                    if (to) return;
                    if (step.about === "review") flow?.review(step.gameId);
                    else if ("gameId" in step) flow?.open(step.gameId);
                }}
            >
                {label}
            </Next>
        </>
    );
};

/** The medal itself. */
export const BadgeLeading = ({
    notification,
}: {
    notification: BadgeEarnedNotification;
}) => {
    const badge = badgeDef(notification.badge);
    return badge ? (
        <BadgeMedal
            badge={badge}
            metal={notification.metal as Metal}
            className="size-10!"
        />
    ) : (
        <IconMark icon={Medal} tone="gold" />
    );
};

export const BadgeEarnedContent = ({
    notification,
    onNavigate,
}: ContentProps<BadgeEarnedNotification>) => {
    const open = useOpen(notification, onNavigate);
    const { user } = useAuth();
    const badge = badgeDef(notification.badge);
    return (
        <Link
            to={user ? profilePath(user.username, "badges") : "/"}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="font-normal text-content-secondary">
                    New badge:
                </span>{" "}
                <span className="group-hover:underline">
                    {badgeName(notification)}
                </span>
            </RowTitle>
            {badge && (
                <p className={BODY}>
                    {badgeText(badge, notification.metal as Metal)}
                </p>
            )}
        </Link>
    );
};

export const WrappedReadyContent = ({
    notification,
    onNavigate,
}: ContentProps<WrappedReadyNotification>) => {
    const open = useOpen(notification, onNavigate);
    const { user } = useAuth();
    return (
        <Link
            to={user ? wrappedPath(user.username, notification.year) : "/"}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="group-hover:underline">
                    PlayRates Wrapped {notification.year}
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    is ready
                </span>
            </RowTitle>
            <p className={BODY}>See what you played this year, and share it.</p>
        </Link>
    );
};

/** The game it is about, where the row has no one to show. A cover is taller
 *  than the other marks, so it says so, and the row makes room. */
export const CoverLeading = ({
    notification,
}: {
    notification: {
        coverUrl: string | null;
        gameTitle: string | null;
        hidden?: boolean;
    };
}) => (
    <span data-cover className="block w-10 shrink-0">
        {notification.hidden ? (
            <HiddenCover className="aspect-3/4 w-full" />
        ) : (
            <GameCover
                sizes="40px"
                coverUrl={notification.coverUrl}
                title={notification.gameTitle ?? ""}
                className="aspect-3/4 w-full overflow-hidden rounded-xs"
            />
        )}
    </span>
);

export const UnknownContent = () => (
    <>
        <RowTitle>New notification</RowTitle>
        <p className={BODY}>Refresh the page to see this one.</p>
    </>
);
