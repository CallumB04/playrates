import { useEffect, useRef, useState } from "react";
import { igdbSized } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import RatingBadge from "../../../components/ui/RatingBadge";
import RatingMeter from "../../../components/ui/RatingMeter";
import { cn } from "../../../lib/cn";
import { hasWideArt } from "../../../lib/wideArt";
import { Go, Step } from "../components/Step";
import { TITLE_ID } from "../lib/stepContext";
import { useJourney, type PickedGame } from "../lib/journeyContext";
import { preload } from "../lib/pictures";
import { useWelcomeShelf } from "../lib/useWelcomeShelf";

const MOST = 5;
/** Long enough to see what was given before the next one comes. */
const SETTLE_MS = 650;

const wide = ({ game }: PickedGame) =>
    hasWideArt(game) ? game.artworkUrl : null;

/** Up to five of the games they've played, one at a time. */
const RateStep = () => {
    const { next } = useJourney();
    const shelf = useWelcomeShelf("played");
    // Settled once, as rating one would otherwise take it out of the list.
    const [games, setGames] = useState<PickedGame[] | null>(null);
    const waiting = shelf.loading || shelf.fetching;
    if (games === null && !waiting) {
        setGames(shelf.games.filter((g) => g.rating === null).slice(0, MOST));
    }

    const passed = useRef(false);
    useEffect(() => {
        if (games?.length !== 0 || passed.current) return;
        passed.current = true;
        next("pass");
    }, [games, next]);

    if (!games?.length) return <Step>{null}</Step>;
    return <Rating games={games} rate={shelf.rate} />;
};

const Rating = ({
    games,
    rate,
}: {
    games: PickedGame[];
    rate: (game: PickedGame, rating: number) => void;
}) => {
    const { next } = useJourney();
    const [at, setAt] = useState(0);
    const [given, setGiven] = useState<Record<number, number>>({});
    const [hover, setHover] = useState<number | null>(null);
    const picked = games[at];
    const { game } = picked;
    const value = given[game.id] ?? null;
    const art = wide(picked);

    useEffect(() => {
        const after = games[at + 1];
        if (after) preload([wide(after)], "1080p");
    }, [games, at]);

    // A new game is read out, as each new step is.
    const shown = useRef(at);
    useEffect(() => {
        if (shown.current === at) return;
        shown.current = at;
        document.getElementById(TITLE_ID)?.focus({ preventScroll: true });
    }, [at]);

    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    // Arrow keys pass through every half point on the way to the right one.
    const byKey = useRef(false);

    const onward = () => {
        clearTimeout(timer.current);
        setHover(null);
        // Sent as they leave it, so a change of mind is one save.
        if (value !== null && value !== picked.rating) rate(picked, value);
        if (at + 1 < games.length) setAt(at + 1);
        else next();
    };
    const onwardNow = useRef(onward);
    useEffect(() => {
        onwardNow.current = onward;
    });

    const give = (rating: number | null) => {
        clearTimeout(timer.current);
        setGiven((was) => {
            const next = { ...was };
            if (rating === null) delete next[game.id];
            else next[game.id] = rating;
            return next;
        });
        if (rating !== null && !byKey.current) {
            timer.current = setTimeout(() => onwardNow.current(), SETTLE_MS);
        }
    };

    const go = (
        <Go onClick={onward}>
            {at + 1 < games.length ? "Next game" : "Continue"}
        </Go>
    );
    return (
        <Step
            foot={go}
            ground={
                <div
                    key={game.id}
                    aria-hidden
                    className="absolute inset-0 -z-10 overflow-hidden"
                >
                    {(art ?? game.coverUrl) && (
                        <img
                            src={
                                art
                                    ? igdbSized(art, "1080p")
                                    : igdbSized(game.coverUrl!, "cover_big")
                            }
                            alt=""
                            className={cn(
                                "wlc-ground size-full scale-110 object-cover",
                                art ? "blur-sm" : "blur-3xl"
                            )}
                        />
                    )}
                    <span className="absolute inset-0 bg-(--ink-950)/50" />
                    <span className="absolute inset-0 bg-linear-to-t from-(--ink-950) via-(--ink-950)/55 to-transparent" />
                </div>
            }
        >
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-5 pb-4 lg:mx-auto lg:w-full lg:max-w-[1080px] lg:flex-row lg:gap-16 lg:pb-0">
                <div key={game.id} className="wlc-cover">
                    <GameCover
                        coverUrl={game.coverUrl}
                        title={game.title}
                        priority
                        sizes="400px"
                        className="aspect-3/4 w-[min(190px,26dvh)] shrink-0 rounded-lg shadow-[0_24px_60px_rgb(0_0_0/0.6)] lg:w-[min(340px,46dvh)]"
                    />
                </div>
                <div className="mt-5 flex w-full flex-col items-center lg:mt-0 lg:items-start">
                    <h1
                        id={TITLE_ID}
                        tabIndex={-1}
                        className="line-clamp-2 pb-1 text-center font-display text-section font-semibold text-balance outline-none lg:text-left lg:text-title"
                    >
                        {game.title}
                    </h1>
                    <p className="mt-3 lg:mt-7">
                        <RatingBadge
                            value={hover ?? value}
                            size="hero"
                            className="sm:text-[56px]! lg:text-[88px]!"
                        />
                    </p>
                    <div
                        className="mt-5 w-full lg:mt-8"
                        onKeyDownCapture={() => {
                            byKey.current = true;
                        }}
                        onPointerDownCapture={() => {
                            byKey.current = false;
                        }}
                    >
                        <RatingMeter
                            key={game.id}
                            onArt
                            label={`Your rating for ${game.title}`}
                            value={value}
                            onChange={give}
                            onHover={setHover}
                        />
                    </div>
                    <div className="mt-5 flex w-full items-center justify-center gap-6 pb-1 lg:mt-10 lg:justify-between lg:pb-0">
                        {games.length > 1 && (
                            <ul className="flex gap-3">
                                {games.map((g, i) => (
                                    <li
                                        key={g.game.id}
                                        className="flex flex-col items-center gap-1.5"
                                    >
                                        <button
                                            type="button"
                                            aria-label={`Rate ${g.game.title}`}
                                            aria-current={i === at || undefined}
                                            onClick={() => {
                                                clearTimeout(timer.current);
                                                if (value !== null)
                                                    rate(picked, value);
                                                setAt(i);
                                            }}
                                            className={cn(
                                                "cursor-pointer rounded-xs focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white",
                                                i === at
                                                    ? "ring-2 ring-white ring-offset-2 ring-offset-(--ink-950)"
                                                    : given[g.game.id] ===
                                                          undefined &&
                                                          "opacity-55"
                                            )}
                                        >
                                            <GameCover
                                                coverUrl={g.game.coverUrl}
                                                title=""
                                                sizes="48px"
                                                className="aspect-3/4 w-12 rounded-xs"
                                            />
                                        </button>
                                        <span className="h-4">
                                            {given[g.game.id] !== undefined && (
                                                <RatingBadge
                                                    value={given[g.game.id]}
                                                />
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div className="ml-auto hidden w-[220px] lg:block">
                            {go}
                        </div>
                    </div>
                </div>
            </div>
        </Step>
    );
};

export default RateStep;
