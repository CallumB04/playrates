import { useEffect, useRef, useState } from "react";
import type { GiveawayPerson } from "@playrates/shared";
import { cn } from "../../../lib/cn";
import { formatCount, plural } from "../../../lib/format";
import WinnerFace from "./WinnerFace";

/* Twice round, so a drum turns even to a nought. */
const STRIP = Array.from({ length: 20 }, (_, i) => i % 10);

const Drum = ({
    digit,
    turned,
    order,
}: {
    digit: number;
    turned: boolean;
    order: number;
}) => (
    <span className="relative h-[1.4em] w-[1.02em] overflow-hidden rounded-[0.16em] bg-(--iris-600) text-white">
        <span
            className="absolute inset-x-0 top-0 flex flex-col transition-transform ease-[cubic-bezier(0.16,0.84,0.24,1)] motion-reduce:transition-none"
            style={{
                transform: `translateY(${(turned ? 10 + digit : 0) * -1.4}em)`,
                transitionDuration: `${1300 + order * 350}ms`,
            }}
        >
            {STRIP.map((n, i) => (
                <span
                    key={i}
                    className="grid h-[1.4em] shrink-0 place-items-center"
                >
                    <span className="cap-box">{n}</span>
                </span>
            ))}
        </span>
    </span>
);

/**
 * How many people are in it, on drums that turn up to the number as it's
 * scrolled to, and again when someone joins. Some of them arrive under it:
 * only those whose profiles anyone can open.
 */
const Entrants = ({
    id,
    count,
    faces,
}: {
    id: string;
    count: number;
    faces: GiveawayPerson[];
}) => {
    const box = useRef<HTMLDivElement>(null);
    const [seen, setSeen] = useState(
        () => typeof IntersectionObserver === "undefined"
    );
    useEffect(() => {
        if (seen || !box.current) return;
        const watcher = new IntersectionObserver(
            ([entry]) => entry?.isIntersecting && setSeen(true),
            { threshold: 0.6 }
        );
        watcher.observe(box.current);
        return () => watcher.disconnect();
    }, [seen]);

    const digits = [...String(count)].map(Number);
    const people = plural(count, "person", "people");
    return (
        <div ref={box}>
            <h2
                id={id}
                aria-label={`${formatCount(count)} ${people} entered`}
                className="flex flex-wrap items-center gap-x-4 gap-y-3 font-display text-content"
            >
                <span
                    aria-hidden
                    className="flex gap-1.5 text-[3.25rem] leading-none font-semibold tabular-nums lg:text-[4rem]"
                >
                    {digits.map((digit, i) => (
                        <Drum
                            // From the right, so another figure joins on the
                            // left and the rest carry on turning.
                            key={digits.length - i}
                            digit={digit}
                            turned={seen}
                            order={i}
                        />
                    ))}
                </span>
                <span aria-hidden className="text-section sm:text-title">
                    {people} entered
                </span>
            </h2>
            {faces.length > 0 && (
                // Whoever doesn't fit on the line is cut from its end whole.
                <div
                    aria-hidden
                    className="mt-5 flex h-11 flex-wrap overflow-hidden pl-2.5"
                >
                    {faces.map((person, i) => (
                        <span
                            key={i}
                            className={cn(
                                "bg-canvas -ml-2.5 grid size-11 shrink-0 place-items-center rounded-full transition-[opacity,scale] duration-300 motion-reduce:transition-none",
                                !seen && "scale-50 opacity-0"
                            )}
                            style={{ transitionDelay: `${300 + i * 80}ms` }}
                        >
                            <WinnerFace person={person} variant="friendRow" />
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Entrants;
