import { useState, type KeyboardEvent } from "react";
import { HYPE_MAX } from "@playrates/shared";
import { Flame } from "lucide-react";
import { HYPE_LEVELS, hypeLabel } from "./hype";
import { cn } from "../../lib/cn";

interface HypeMeterProps {
    value: number | null;
    /** Named in the question, while it loads too. */
    gameTitle?: string;
    onChange: (value: number | null) => void;
    disabled?: boolean;
    /** Sharing a row with another field from md: labelled above, and in a
     *  box as tall as that field, the flames at its right. */
    inRow?: boolean;
    className?: string;
}

/**
 * Five flames for how much you want to play a game on your backlog. Each is
 * a finger's width on a phone, so a tap is enough; pressing the same one
 * again puts them all out.
 */
const HypeMeter = ({
    value,
    gameTitle,
    onChange,
    disabled = false,
    inRow = false,
    className,
}: HypeMeterProps) => {
    const [hover, setHover] = useState<number | null>(null);
    const shown = hover ?? value ?? 0;
    const question = `How hyped are you to play ${gameTitle ?? "it"}?`;

    const set = (next: number) => {
        if (disabled) return;
        onChange(next === value ? null : next);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (disabled) return;
        const to = (next: number | null) => {
            event.preventDefault();
            onChange(next);
        };
        const now = value ?? 0;
        switch (event.key) {
            case "ArrowRight":
            case "ArrowUp":
                return to(Math.min(HYPE_MAX, now + 1));
            case "ArrowLeft":
            case "ArrowDown":
                return to(now <= 1 ? null : now - 1);
            case "Home":
                return to(1);
            case "End":
                return to(HYPE_MAX);
            case "Backspace":
            case "Delete":
                return to(null);
        }
    };

    return (
        <div
            className={cn(
                "grid gap-2.5 rounded-md border border-subtle bg-surface-sunken/50 px-5 py-4",
                inRow &&
                    "md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-4 md:gap-y-2 md:rounded-none md:border-0 md:bg-transparent md:p-0",
                className
            )}
        >
            <span
                className={cn(
                    "text-label text-content-muted",
                    inRow && "md:col-span-full md:truncate"
                )}
            >
                {question}
            </span>

            {inRow && (
                // The box itself, behind the two it holds.
                <span
                    aria-hidden
                    className="col-span-full row-start-2 h-11 rounded-sm border border-subtle bg-surface-field max-md:hidden"
                />
            )}

            <div
                role="slider"
                aria-label={question}
                aria-valuemin={0}
                aria-valuemax={HYPE_MAX}
                aria-valuenow={value ?? 0}
                aria-valuetext={value === null ? "No hype" : hypeLabel(value)}
                aria-disabled={disabled || undefined}
                tabIndex={disabled ? -1 : 0}
                onKeyDown={onKeyDown}
                onPointerLeave={() => setHover(null)}
                className={cn(
                    "flex w-max gap-1 rounded-sm",
                    inRow &&
                        "md:col-start-2 md:row-start-2 md:mr-1.5 md:self-center",
                    "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand",
                    disabled && "pointer-events-none opacity-60"
                )}
            >
                {HYPE_LEVELS.map((level) => {
                    const lit = level <= shown;
                    return (
                        <button
                            key={level}
                            type="button"
                            tabIndex={-1}
                            aria-label={hypeLabel(level)}
                            onPointerEnter={(event) =>
                                event.pointerType === "mouse" && setHover(level)
                            }
                            onClick={() => set(level)}
                            className={cn(
                                "grid size-12 cursor-pointer place-items-center rounded-md transition-colors duration-150 sm:size-10",
                                inRow && "md:size-8 md:rounded-sm",
                                lit
                                    ? "bg-flame-quiet text-flame"
                                    : "text-content-muted/60 hover:bg-surface-hover"
                            )}
                        >
                            <Flame
                                aria-hidden
                                strokeWidth={lit ? 1.75 : 1.5}
                                className={cn(
                                    "size-7 sm:size-6",
                                    inRow && "md:size-5",
                                    lit && "fill-current"
                                )}
                            />
                        </button>
                    );
                })}
            </div>

            <p
                className={cn(
                    "text-label-sm text-content-muted",
                    inRow &&
                        "md:col-start-1 md:row-start-2 md:self-center md:pl-3.5"
                )}
            >
                Press the same flame again to clear it.
            </p>
        </div>
    );
};

export default HypeMeter;
