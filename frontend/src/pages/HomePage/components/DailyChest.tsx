import { useState } from "react";
import { MAX_CHEST_STEP } from "@playrates/shared";
import Button from "../../../components/ui/Button";
import { cardClass } from "../../../components/ui/cardClass";
import { TokenCoin } from "../../../components/progress/TokenAmount";
import { useDailyChest, useOpenChest } from "../../../hooks/queries/useChest";
import { cn } from "../../../lib/cn";
import { plural } from "../../../lib/format";
import ChestArt from "./ChestArt";

const COINS = ["22%", "44%", "64%"];

const range = ({ min, max }: { min: number; max: number }) =>
    `${min}–${max} tokens`;

/**
 * The day's chest, on home: a few tokens for coming back, more for each
 * day in a row, a step back for each day missed. What it holds is shown
 * before it's opened, and nothing counts down or nags.
 */
const DailyChest = () => {
    const { data: chest } = useDailyChest();
    const open = useOpenChest();
    // Opened here and now, so the lid lifts once; not on a later visit.
    const [fresh, setFresh] = useState(false);

    if (!chest) return null;

    return (
        <section
            aria-labelledby="daily-chest"
            className={cardClass(
                "relative isolate flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden sm:flex-nowrap sm:gap-5",
                { padding: "none" }
            )}
        >
            {/* Lamplight behind the chest, warmer once it's open. */}
            <span
                aria-hidden
                className={cn(
                    "absolute -top-16 -left-12 -z-10 size-56 rounded-full bg-[radial-gradient(circle,rgb(242_201_76/0.22),transparent_65%)] transition-opacity duration-700",
                    chest.opened ? "opacity-100" : "opacity-60"
                )}
            />
            <div className="relative flex min-w-0 flex-1 items-center gap-4 py-4 pl-4 sm:gap-5 sm:py-5 sm:pl-5">
                <div className="relative w-16 shrink-0 sm:w-24">
                    <ChestArt open={chest.opened} fresh={fresh} />
                    {fresh &&
                        COINS.map((left, i) => (
                            <span
                                key={left}
                                aria-hidden
                                className="absolute top-1/4 animate-chest-coin opacity-0"
                                style={{
                                    left,
                                    animationDelay: `${180 + i * 110}ms`,
                                }}
                            >
                                <TokenCoin className="size-3.5" />
                            </span>
                        ))}
                </div>
                <div className="min-w-0">
                    <h2
                        id="daily-chest"
                        className="text-body font-semibold text-content"
                    >
                        Daily chest
                    </h2>
                    <p
                        role="status"
                        className="mt-0.5 text-body-sm text-content-secondary"
                    >
                        {chest.opened ? (
                            <>
                                <span className="inline-flex items-center gap-1 font-mono font-semibold text-content tabular-nums">
                                    <TokenCoin className="size-3.5" />+
                                    {chest.tokens}
                                </span>{" "}
                                {plural(chest.tokens ?? 0, "token")} today.
                                Tomorrow’s holds {range(chest.next.range)}.
                            </>
                        ) : (
                            <>Holds {range(chest.range)} today.</>
                        )}
                    </p>
                    <Steps step={chest.step} />
                </div>
            </div>
            {!chest.opened && (
                <div className="w-full px-4 pb-4 sm:w-auto sm:py-5 sm:pr-5 sm:pl-0">
                    <Button
                        onClick={() =>
                            open.mutate(undefined, {
                                onSuccess: () => setFresh(true),
                            })
                        }
                        disabled={open.isPending}
                        className="w-full sm:w-auto"
                    >
                        {open.isPending ? "Opening…" : "Open"}
                    </Button>
                </div>
            )}
        </section>
    );
};

/** Five marks for the five steps, and the same in words. */
const Steps = ({ step }: { step: number }) => (
    <div className="mt-2 flex items-center gap-2">
        <span aria-hidden className="flex gap-1">
            {Array.from({ length: MAX_CHEST_STEP }, (_, i) => (
                <span
                    key={i}
                    className={cn(
                        "h-1.5 w-4 rounded-xs",
                        i < step
                            ? "bg-[linear-gradient(90deg,#fff1b8,#f2c94c,#c08a12)]"
                            : "bg-surface-sunken"
                    )}
                />
            ))}
        </span>
        <span className="text-label-sm text-content-muted">
            {step === 1
                ? "Grows a step for each day in a row"
                : step >= MAX_CHEST_STEP
                  ? `${step} days in a row: as big as it gets`
                  : `${step} days in a row`}
        </span>
    </div>
);

export default DailyChest;
