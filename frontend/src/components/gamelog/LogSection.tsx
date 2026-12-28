import type { ReactNode, Ref } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn";

interface LogSectionProps {
    id: string;
    icon: LucideIcon;
    title: string;
    /** What's in it, or could be, while it's closed. */
    summary: string;
    /** Whether the summary is something of theirs. */
    filled: boolean;
    open: boolean;
    onToggle: () => void;
    ref?: Ref<HTMLDivElement>;
    children: ReactNode;
}

/** A part of a log most never fill in, behind one press: closed, it says
 *  what's in it, and it opens where it is. */
const LogSection = ({
    id,
    icon: Icon,
    title,
    summary,
    filled,
    open,
    onToggle,
    ref,
    children,
}: LogSectionProps) => (
    <div
        ref={ref}
        className="min-w-0 scroll-my-3 rounded-md border border-subtle"
    >
        <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={onToggle}
            className={cn(
                "group/section flex w-full cursor-pointer items-center gap-3.5 rounded-md px-4 text-left hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                open ? "min-h-14" : "min-h-18"
            )}
        >
            <Icon
                size={20}
                aria-hidden
                className={cn(
                    "shrink-0",
                    filled ? "text-brand-text" : "text-content-secondary"
                )}
            />
            <span className="min-w-0 flex-1">
                <span className="block text-body font-medium text-content">
                    {title}
                </span>
                {!open && (
                    <span
                        className={cn(
                            "block truncate text-body-sm",
                            filled
                                ? "text-content-secondary"
                                : "text-content-muted"
                        )}
                    >
                        {summary}
                    </span>
                )}
            </span>
            <ChevronDown
                size={18}
                aria-hidden
                className={cn(
                    "shrink-0 text-content-muted transition-transform group-hover/section:text-content",
                    open && "rotate-180"
                )}
            />
        </button>
        {open && (
            <div id={id} className="px-4 pt-1 pb-4">
                {children}
            </div>
        )}
    </div>
);

export default LogSection;
