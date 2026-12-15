import { useState } from "react";
import { MAX_CHEST_STEP, type DailyChest } from "@playrates/shared";
import Button from "../ui/Button";
import { TokenCoin } from "../progress/TokenAmount";
import { useOpenChest } from "../../hooks/queries/useChest";
import { cn } from "../../lib/cn";
import { plural } from "../../lib/format";
import ChestArt from "./ChestArt";

const COINS = ["22%", "44%", "64%"];

const range = ({ min, max }: { min: number; max: number }) =>
    `${min}–${max} tokens`;

/**
 * The day's chest, behind the header's chest: a few tokens for coming back,
 * more for each day in a row, a step back for each day missed. What it
 * holds is shown before it's opened, and nothing counts down or nags.
 */
const ChestPanel = ({
    chest,
    titleId,
}: {
    chest: DailyChest;
    titleId: string;
}) => {
    const open = useOpenChest();
    // Opened here and now, so the lid lifts once; not on a later look.
    const [fresh, setFresh] = useState(false);

    return (
        <div className="isolate">
            <div className="flex items-center gap-4">
                <div className="relative w-20 shrink-0">
                    {/* Lamplight behind the chest, warmer once it's open. */}
                    <span
                        aria-hidden
                        className={cn(
                            "absolute -inset-8 -z-10 rounded-full bg-[radial-gradient(circle,rgb(242_201_76/0.22),transparent_65%)] transition-opacity duration-700",
                            chest.opened ? "opacity-100" : "opacity-60"
                        )}
                    />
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
                        id={titleId}
                        className="font-display text-lg font-semibold text-content"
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
                </div>
            </div>
            <Steps step={chest.step} />
            {!chest.opened && (
                <Button
                    onClick={() =>
                        open.mutate(undefined, {
                            onSuccess: () => setFresh(true),
                        })
                    }
                    disabled={open.isPending}
                    className="mt-4 w-full"
                >
                    {open.isPending ? "Opening…" : "Open"}
                </Button>
            )}
        </div>
    );
};

/** Five marks for the five steps, and the same in words. */
const Steps = ({ step }: { step: number }) => (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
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

export default ChestPanel;
