import { eventEnd, type EventTiming } from "@playrates/shared";
import { cn } from "../../lib/cn";
import { countdownParts } from "../../lib/events";
import { formatWeekdayTime } from "../../lib/format";
import CountdownUnits, { type CountdownSize } from "./CountdownUnits";
import { useNow } from "./useNow";

/**
 * The time to an event, ticking: days, hours, minutes and seconds in one
 * strip. Once it starts it says so, with when it ends under it, and once
 * it's over, when it did, so the date beside it never stands alone.
 */
const Countdown = ({
    event,
    size = "md",
    className,
}: {
    event: { startsAt: string; endsAt: string | null; timing: EventTiming };
    size?: CountdownSize;
    className?: string;
}) => {
    const now = useNow();
    const left = countdownParts(event.startsAt, now);

    if (!left) {
        const over = now >= eventEnd(event);
        const end = event.endsAt ?? new Date(eventEnd(event)).toISOString();
        const when =
            over || event.endsAt
                ? `${over ? "Ended" : "Ends"} ${formatWeekdayTime(end)}`
                : null;
        return (
            <div
                className={cn(
                    "flex min-w-0 items-start gap-2 text-body-sm",
                    className
                )}
            >
                <span
                    aria-hidden
                    className="relative mt-1.5 flex size-2 shrink-0"
                >
                    {!over && (
                        <span className="absolute inset-0 rounded-full bg-accent opacity-60 motion-safe:animate-ping" />
                    )}
                    <span
                        className={cn(
                            "relative size-2 rounded-full",
                            over ? "bg-content-muted" : "bg-accent"
                        )}
                    />
                </span>
                <p className="flex min-w-0 flex-col">
                    <span className="font-semibold text-content">
                        {over ? "Finished" : "On now"}
                    </span>
                    {when && (
                        <span className="whitespace-nowrap text-content-secondary">
                            {when}
                        </span>
                    )}
                </p>
            </div>
        );
    }

    return (
        <CountdownUnits
            left={left}
            label="Starts in"
            size={size}
            className={className}
        />
    );
};

export default Countdown;
