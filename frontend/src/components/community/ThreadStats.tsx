import type { LucideIcon } from "lucide-react";
import {
    HeartHandshake,
    MessageSquare,
    MessagesSquare,
    Swords,
    Gamepad2,
    Users,
} from "lucide-react";
import type { ThreadTopic } from "@playrates/shared";
import { formatCount, formatMessageCount, plural } from "../../lib/format";
import { cn } from "../../lib/cn";

/* An icon for each, so the figures read as a pair when they stack. */
const Stat = ({
    icon: Icon,
    figure,
    label,
    className,
}: {
    icon: LucideIcon;
    figure: string;
    label: string;
    className?: string;
}) => (
    <span className={cn("inline-flex items-center gap-1", className)}>
        <Icon size={13} aria-hidden className="shrink-0" />
        <span className="font-mono text-content tabular-nums">{figure}</span>
        {label}
    </span>
);

/** Every message in a thread, however long ago. */
export const MessageCount = ({
    count,
    className,
}: {
    count: number;
    className?: string;
}) => (
    <Stat
        icon={MessageSquare}
        figure={formatMessageCount(count)}
        label={plural(count, "message")}
        className={className}
    />
);

/** How many people have posted in a thread. */
export const PeopleCount = ({
    count,
    className,
}: {
    count: number;
    className?: string;
}) => (
    <Stat
        icon={Users}
        figure={formatCount(count)}
        label={plural(count, "person", "people")}
        className={className}
    />
);

// Here beside the thread figures rather than a file of their own: every
// new chunk lengthens the preload map the first page carries.
const TOPIC_ICONS: Record<ThreadTopic, LucideIcon> = {
    general: MessagesSquare,
    retro: Gamepad2,
    lfg: Swords,
    parents: HeartHandshake,
};

export const TopicIcon = ({
    topic,
    size,
    className,
}: {
    topic: ThreadTopic;
    size: number;
    className?: string;
}) => {
    const Icon = TOPIC_ICONS[topic];
    return <Icon size={size} aria-hidden className={className} />;
};

/** Where a game thread has its cover, a topic thread has its sign. */
export const TopicTile = ({
    topic,
    className,
}: {
    topic: ThreadTopic;
    className?: string;
}) => (
    <span
        aria-hidden
        className={cn(
            "flex aspect-3/4 items-center justify-center rounded-xs border border-subtle bg-surface-raised text-brand-text",
            className
        )}
    >
        <TopicIcon topic={topic} size={18} />
    </span>
);
