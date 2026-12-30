import { cn } from "../../lib/cn";
import type { countdownParts } from "../../lib/events";
import { plural } from "../../lib/format";

const NUMBER = {
    md: "text-xl sm:text-2xl",
    lg: "text-2xl sm:text-4xl",
    xl: "text-[2rem] sm:text-[2.375rem]",
} as const;

export type CountdownSize = keyof typeof NUMBER;

/** Days, hours, minutes and seconds in one strip. */
const CountdownUnits = ({
    left,
    label,
    size = "md",
    className,
}: {
    left: NonNullable<ReturnType<typeof countdownParts>>;
    /** What it's counting to, as it's read out: "Starts in". */
    label: string;
    size?: CountdownSize;
    className?: string;
}) => {
    const units = [
        { value: left.days, label: plural(left.days, "day") },
        { value: left.hours, label: "hrs" },
        { value: left.minutes, label: "min" },
        { value: left.seconds, label: "sec" },
    ];
    return (
        <div
            role="timer"
            aria-label={`${label} ${left.days} days, ${left.hours} hours and ${left.minutes} minutes`}
            className={cn(
                "inline-flex divide-x divide-subtle overflow-hidden rounded-md border border-subtle bg-surface/60 backdrop-blur-md",
                className
            )}
        >
            {units.map((unit) => (
                <span
                    key={unit.label}
                    aria-hidden
                    className="flex min-w-12 flex-1 basis-0 flex-col items-center px-2.5 py-2 sm:min-w-16 sm:px-3.5"
                >
                    <span
                        className={cn(
                            "font-display leading-none text-content tabular-nums",
                            NUMBER[size]
                        )}
                    >
                        {String(unit.value).padStart(2, "0")}
                    </span>
                    <span className="mt-1.5 text-label-sm leading-none text-content-muted">
                        {unit.label}
                    </span>
                </span>
            ))}
        </div>
    );
};

export default CountdownUnits;
