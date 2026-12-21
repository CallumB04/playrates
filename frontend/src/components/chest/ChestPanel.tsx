import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MAX_CHEST_STEP, type DailyChest } from "@playrates/shared";
import Button from "../ui/Button";
import { TokenCoin } from "../progress/TokenAmount";
import { useOpenChest } from "../../hooks/queries/useChest";
import { cn } from "../../lib/cn";
import { formatWait, plural } from "../../lib/format";
import { queryKeys } from "../../api";
import ChestArt from "./ChestArt";

const COINS = ["22%", "44%", "64%"];

/**
 * The day's chest, behind the header's chest: a few tokens for coming back,
 * more for each day in a row, a step back for each day missed. Kept simple:
 * what it holds, then what it gave; tomorrow's stays the API's business,
 * and nothing nags.
 */
const ChestPanel = ({
    chest,
    titleId,
}: {
    chest: DailyChest;
    titleId: string;
}) => {
    const open = useOpenChest();
    const client = useQueryClient();
    // Opened here and now, so the lid lifts once; not on a later look.
    const [fresh, setFresh] = useState(false);
    // Ticks each half minute while there's a next chest to wait for.
    const [now, setNow] = useState(() => Date.now());
    const waitUntil = chest.opened ? chest.nextAt : undefined;
    const left = waitUntil ? Date.parse(waitUntil) - now : null;
    useEffect(() => {
        if (!waitUntil) return;
        const id = window.setInterval(() => setNow(Date.now()), 30_000);
        return () => window.clearInterval(id);
    }, [waitUntil]);
    // The wait's over: ask again, and the new day's chest comes back shut.
    const ready = left !== null && left <= 0;
    useEffect(() => {
        if (ready) {
            void client.invalidateQueries({
                queryKey: queryKeys.progress.chest,
            });
        }
    }, [ready, client]);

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
                    {/* One row, centred, so the coin and figure sit level
                        with the words rather than on their baseline. Shut,
                        it's what might be inside; open, what came out. */}
                    <p
                        role="status"
                        className="mt-1 flex items-center gap-1.5 text-body-sm text-content-secondary"
                    >
                        <TokenCoin className="size-4 shrink-0" />
                        {chest.opened ? (
                            <>
                                <span className="font-mono font-semibold text-content tabular-nums">
                                    +{chest.tokens}
                                </span>{" "}
                                {plural(chest.tokens ?? 0, "token")} added
                            </>
                        ) : (
                            <>
                                <span className="font-mono font-semibold text-content tabular-nums">
                                    {chest.range.min}–{chest.range.max}
                                </span>{" "}
                                tokens inside
                            </>
                        )}
                    </p>
                    <p className="mt-0.5 text-label-sm text-content-muted">
                        {chest.opened
                            ? `It could have held ${chest.range.min} to ${chest.range.max}.`
                            : "Open it to see how many you get."}
                    </p>
                </div>
            </div>
            <Steps step={chest.step} />
            {/* Still there once opened, shut until the next one, so it's
                plain when to come back. */}
            {(!chest.opened || left !== null) && (
                <Button
                    onClick={() =>
                        open.mutate(undefined, {
                            onSuccess: () => setFresh(true),
                        })
                    }
                    disabled={chest.opened || open.isPending}
                    className="mt-4 w-full"
                >
                    {chest.opened
                        ? `Next chest in ${formatWait(left ?? 0)}`
                        : open.isPending
                          ? "Opening…"
                          : "Open chest"}
                </Button>
            )}
        </div>
    );
};

/** Five bars across the panel, one lit for each day in a row: the bars
 *  say it, the words are for a screen reader. */
const Steps = ({ step }: { step: number }) => (
    <div className="mt-4 flex gap-1.5">
        {Array.from({ length: MAX_CHEST_STEP }, (_, i) => (
            <span
                key={i}
                aria-hidden
                className={cn(
                    "h-2 flex-1 rounded-xs",
                    i < step
                        ? "bg-[linear-gradient(90deg,#fff1b8,#f2c94c,#c08a12)]"
                        : "bg-strong"
                )}
            />
        ))}
        <span className="sr-only">
            {step} {plural(step, "day")} in a row
        </span>
    </div>
);

export default ChestPanel;
