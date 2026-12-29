import type { ReactNode } from "react";
import {
    ArrowBigUp,
    Bookmark,
    Flame,
    Heart,
    MessageSquare,
    Star,
    type LucideIcon,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { NOTIFICATION_TONES, type NotificationTone } from "./notificationTones";

/** Shapes that read better filled; the rest are drawn in line. */
const SOLID = new Set<LucideIcon>([
    ArrowBigUp,
    Bookmark,
    Flame,
    Heart,
    MessageSquare,
    Star,
]);
const fillOf = (icon: LucideIcon) =>
    SOLID.has(icon) ? "currentColor" : "none";

interface MarkProps {
    icon: LucideIcon;
    tone: NotificationTone;
}

/** The mark a notification shows when it has no face or cover to show. */
const IconMark = ({ icon: Icon, tone }: MarkProps) => (
    <span
        className={cn(
            "grid size-10 shrink-0 place-items-center rounded-sm",
            NOTIFICATION_TONES[tone]
        )}
    >
        <Icon size={20} strokeWidth={2.25} fill={fillOf(Icon)} aria-hidden />
    </span>
);

/** A face, with what it's about in its corner. The face is cut away round
 *  the mark, so there's a clean gap whatever the row behind it is. */
export const MarkedFace = ({
    icon: Icon,
    tone,
    children,
}: MarkProps & { children: ReactNode }) => (
    <span className="relative size-10 shrink-0">
        <span className="block [mask-image:radial-gradient(circle_10px_at_34px_34px,transparent_9.5px,#000_10px)]">
            {children}
        </span>
        <span
            aria-hidden
            className={cn(
                "absolute -right-0.5 -bottom-0.5 grid size-4 place-items-center rounded-full",
                NOTIFICATION_TONES[tone]
            )}
        >
            <Icon size={10} strokeWidth={2.75} fill={fillOf(Icon)} />
        </span>
    </span>
);

export default IconMark;
