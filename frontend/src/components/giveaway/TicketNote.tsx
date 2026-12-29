import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";
import { eventPath } from "@playrates/shared";
import { useLiveGiveaway } from "../../hooks/queries/useGiveaway";
import { cn } from "../../lib/cn";

/** While a giveaway's on, what a friend is worth in it: a line beside an
 *  invite, and nothing at all once it's over. */
const TicketNote = ({
    className,
    onClick,
}: {
    className?: string;
    onClick?: () => void;
}) => {
    const live = useLiveGiveaway();
    if (!live) return null;
    return (
        <Link
            to={eventPath(live.event.slug)}
            onClick={onClick}
            className={cn(
                "group flex min-h-12 items-center gap-2.5 rounded-md bg-accent-fill px-3.5 py-2 text-body-sm font-medium text-accent-ink transition-colors hover:bg-accent-fill-hover",
                className
            )}
        >
            <Ticket size={18} aria-hidden className="shrink-0" />
            <span>
                You also get a ticket in our{" "}
                <span className="font-semibold group-hover:underline">
                    {live.event.name}
                </span>
            </span>
        </Link>
    );
};

export default TicketNote;
