import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    pounds,
    type GiveawayDetail,
    type GiveawayWinner,
} from "@playrates/shared";
import BrandPattern from "../../../components/ui/BrandPattern";
import Wordmark from "../../../components/ui/Wordmark";
import { useOverlay } from "../../../hooks/useOverlay";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import { cn } from "../../../lib/cn";
import { formatCount, plural } from "../../../lib/format";
import {
    WHEEL_SEGMENTS,
    WHEEL_WINNER,
    wheelPeople,
} from "../../../lib/giveaway";
import { burst } from "../../../lib/particles";
import WinnerFace from "./WinnerFace";

const SPIN_MS = 7000;
const TURNS = 6;
const STEP = 360 / WHEEL_SEGMENTS;

/** A slice of a 200 wide wheel, pointing straight up. */
const SLICE = (() => {
    const half = ((STEP / 2) * Math.PI) / 180;
    const x = 100 * Math.sin(half);
    const y = 100 * Math.cos(half);
    return `M0 0 L${-x} ${-y} A100 100 0 0 1 ${x} ${-y} Z`;
})();

/**
 * The draw, shown: a wheel of the people in it, turning until it stops on
 * whoever won. The winner was picked by the server as the giveaway ended,
 * so it's the same for everyone, however often it's watched.
 */
const Wheel = ({
    giveaway,
    winner,
    onClose,
}: {
    giveaway: GiveawayDetail;
    winner: GiveawayWinner;
    onClose: () => void;
}) => {
    useOverlay(onClose);
    const still = usePrefersReducedMotion();
    const [landed, setLanded] = useState(still);
    const canvas = useRef<HTMLCanvasElement>(null);
    const people = useMemo(
        () => wheelPeople(giveaway, winner.person),
        [giveaway, winner]
    );

    useEffect(() => {
        if (landed) return;
        const timer = setTimeout(() => setLanded(true), SPIN_MS + 250);
        return () => clearTimeout(timer);
    }, [landed]);

    useEffect(() => {
        if (!landed || still || !canvas.current) return;
        return burst(canvas.current, {
            colours: ["#ffffff", "#ffc933", "#ffe08a"],
        });
    }, [landed, still]);

    const name = winner.person.username ?? "A member";
    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wheel-title"
            className="dark fixed inset-0 isolate z-70 flex h-dvh flex-col items-center overflow-hidden text-white [--wheel:max(150vw,125dvh)] sm:[--wheel:min(1180px,150dvh)]"
        >
            <span aria-hidden className="absolute inset-0 -z-20">
                <BrandPattern
                    lit="none"
                    cell={150}
                    className="brand-ground [--mark-deep:#6440e6]! [--mark-light:#7150f3]!"
                />
            </span>
            <Wordmark onMedia className="mt-8 h-6 shrink-0 lg:h-7" />

            <div className="grid flex-1 place-items-center px-6 text-center *:col-start-1 *:row-start-1">
                <div
                    className={cn(
                        "transition-opacity duration-300",
                        landed && "opacity-0"
                    )}
                    aria-hidden={landed}
                >
                    <p className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[3rem]">
                        Picking a winner
                    </p>
                    <dl className="mt-4 flex justify-center gap-8 text-white/85">
                        {[
                            [
                                giveaway.entrants,
                                plural(giveaway.entrants, "person", "people"),
                            ],
                            [
                                giveaway.tickets ?? 0,
                                plural(giveaway.tickets ?? 0, "ticket"),
                            ],
                        ].map(([n, what]) => (
                            <div
                                key={what}
                                className="flex flex-row-reverse items-baseline gap-1.5"
                            >
                                <dt className="text-body-sm">{what}</dt>
                                <dd className="font-display text-section text-white tabular-nums">
                                    {formatCount(n as number)}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
                {landed && (
                    <div className="animate-fade-up">
                        <h1
                            id="wheel-title"
                            className="font-display text-[2.5rem] leading-[1.05] font-semibold tracking-tight wrap-anywhere lg:text-[4.5rem]"
                        >
                            {name} won
                        </h1>
                        <p className="mt-3 text-body text-white/90 lg:text-[1.25rem]">
                            {pounds(giveaway.drawPrize)} Steam gift card
                        </p>
                    </div>
                )}
            </div>
            {!landed && (
                <h1 id="wheel-title" className="sr-only">
                    Picking a winner
                </h1>
            )}

            {/* Its top half: the rest is under the foot of the screen. */}
            <div className="relative h-[calc(var(--wheel)*0.36)] w-full shrink-0">
                <span
                    aria-hidden
                    className="absolute top-[-14px] left-1/2 z-10 h-11 w-9 -translate-x-1/2 bg-white drop-shadow-[0_4px_8px_rgb(20_5_60/0.45)] [clip-path:polygon(0_0,100%_0,50%_100%)]"
                />
                <div
                    aria-hidden
                    className="absolute top-0 left-1/2 size-(--wheel) -translate-x-1/2 rounded-full shadow-[0_0_0_10px_rgb(255_255_255/0.16),0_-10px_70px_rgb(20_5_60/0.5)]"
                >
                    <div
                        className="size-full rounded-full"
                        style={
                            still
                                ? undefined
                                : {
                                      animation: `giveaway-spin ${SPIN_MS}ms cubic-bezier(0.13,0.72,0.12,1) both`,
                                  }
                        }
                    >
                        <svg
                            viewBox="-100 -100 200 200"
                            className="absolute inset-0 size-full"
                        >
                            {people.map((_, i) => (
                                <path
                                    key={i}
                                    d={SLICE}
                                    transform={`rotate(${i * STEP})`}
                                    className="transition-[fill] duration-500"
                                    fill={
                                        landed && i === WHEEL_WINNER
                                            ? "var(--gold-500)"
                                            : i % 2
                                              ? "#3b2390"
                                              : "#4a2db3"
                                    }
                                />
                            ))}
                        </svg>
                        {people.map((person, i) => (
                            <span
                                key={i}
                                className="absolute inset-0"
                                style={{ transform: `rotate(${i * STEP}deg)` }}
                            >
                                <span
                                    className={cn(
                                        "absolute top-[3.4%] left-1/2 w-[8.4%] -translate-x-1/2 transition-[scale,opacity] duration-500 *:size-auto! *:w-full!",
                                        landed &&
                                            (i === WHEEL_WINNER
                                                ? "scale-115"
                                                : "opacity-45")
                                    )}
                                >
                                    <WinnerFace
                                        person={person}
                                        variant="review"
                                    />
                                </span>
                            </span>
                        ))}
                    </div>
                </div>
                <div className="absolute inset-x-0 bottom-[max(--spacing(6),env(safe-area-inset-bottom))] z-10 flex justify-center px-5">
                    <button
                        type="button"
                        onClick={onClose}
                        className={cn(
                            "min-h-13 w-full max-w-72 cursor-pointer rounded-sm px-6 font-display text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white",
                            landed
                                ? "bg-white text-(--ink-950) shadow-[0_10px_24px_rgb(20_5_60/0.4)]"
                                : "text-white/85 hover:text-white"
                        )}
                    >
                        {landed ? "See the results" : "Skip"}
                    </button>
                </div>
            </div>
            <canvas
                ref={canvas}
                aria-hidden
                className="pointer-events-none absolute inset-0 size-full"
            />
            <style>{`@keyframes giveaway-spin{from{transform:rotate(0)}to{transform:rotate(${TURNS * 360}deg)}}`}</style>
        </div>,
        document.body
    );
};

export default Wheel;
