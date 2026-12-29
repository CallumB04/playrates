import type { LucideIcon } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/cn";

interface LogSectionProps {
    /** What it opens, under the row it's in. */
    controls: string;
    icon: LucideIcon;
    title: string;
    /** What's in it, or could be. */
    summary: string;
    /** Whether the summary is something of theirs. */
    filled: boolean;
    open: boolean;
    onToggle: () => void;
}

/** The way into a part of a log most never fill in. It says what's in it, and
 *  stays where it is as it opens. */
const LogSection = ({
    controls,
    icon: Icon,
    title,
    summary,
    filled,
    open,
    onToggle,
}: LogSectionProps) => (
    <button
        type="button"
        aria-expanded={open}
        aria-controls={controls}
        onClick={onToggle}
        className={cn(
            "group/section flex min-h-14 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-md border px-3 text-left transition-colors sm:min-h-16 sm:gap-3.5 sm:px-4",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            open
                ? "border-brand bg-brand-subtle"
                : "border-subtle hover:bg-surface-hover"
        )}
    >
        <Icon
            size={20}
            aria-hidden
            className={cn(
                "shrink-0",
                filled || open ? "text-brand-text" : "text-content-secondary"
            )}
        />
        <span className="min-w-0 flex-1">
            <span className="block truncate text-body-sm font-medium text-content sm:text-body">
                {title}
            </span>
            <span
                className={cn(
                    "block truncate text-label-sm sm:text-body-sm",
                    // On a phone only what's theirs: a hint is cut short.
                    filled
                        ? "text-content-secondary"
                        : "text-content-muted max-sm:hidden"
                )}
            >
                {summary}
            </span>
        </span>
        <ChevronDown
            size={18}
            aria-hidden
            className={cn(
                "shrink-0 text-content-muted transition-transform duration-240 group-hover/section:text-content",
                open && "rotate-180"
            )}
        />
    </button>
);

export default LogSection;
