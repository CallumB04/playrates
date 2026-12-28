import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { Dices, Play, RotateCw } from "lucide-react";
import { igdbSized, type PickCandidate } from "@playrates/shared";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { cn } from "../../lib/cn";
import {
    goRound,
    pickGame,
    REEL_IDLE,
    reelOrder,
    reelTo,
} from "../../lib/pickNext/pick";
import { primeTicks } from "../../lib/pickNext/reelSound";
import { hasWideArt } from "../../lib/wideArt";
import GameCover from "../game/GameCover";
import HypeFlames from "../gamelog/HypeFlames";
import Button from "../ui/Button";
import PickReel from "./PickReel";
import { sourceLine } from "./pickCopy";

export interface SpinStageProps {
    candidates: PickCandidate[];
    onPlay: (candidate: PickCandidate) => void;
    saving?: boolean;
    /** A whole screen, or a large popup over the page. */
    size: "page" | "popup";
    heading: string;
    /** For a dialog to be named by. */
    headingId?: string;
    /** The game it stopped on, and null once it's spun again. */
    onResult?: (candidate: PickCandidate | null) => void;
    /** Under the reel before it's spun: what it picks from. */
    extra?: ReactNode;
}

/** The covers' width, held back where the screen is short, and how much
 *  bigger the pick stands once it's landed. */
const SIZES = {
    page: "[--w:min(118px,16dvh)] sm:[--w:min(140px,17dvh)] lg:[--w:min(176px,20dvh)]",
    popup: "[--w:min(118px,16dvh)] sm:[--w:min(128px,16dvh)] lg:[--w:min(150px,18dvh)]",
};
/* --from is the reel's own 1.4 over the size it grows to. */
const WON = "[--won:2] [--from:0.7] sm:[--won:1.66] sm:[--from:0.843]";

/** The pick's art over everything behind the stage. */
const Flood = ({ game }: { game: PickCandidate["game"] }) => {
    const wide = hasWideArt(game);
    const url = wide ? game.artworkUrl : game.coverUrl;
    return (
        <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
            {url && (
                <img
                    key={url}
                    src={igdbSized(url, wide ? "1080p" : "cover_big")}
                    alt=""
                    className={cn(
                        "size-full animate-pick-flood object-cover",
                        // No wide picture: the cover's colours, not a
                        // corner of it blown up.
                        !wide && "blur-3xl"
                    )}
                />
            )}
            <span className="absolute inset-0 bg-(--ink-950)/40" />
            <span className="absolute inset-0 bg-linear-to-t from-(--ink-950) via-(--ink-950)/40 to-(--ink-950)/30" />
        </div>
    );
};

/**
 * Picks a game to play next: a reel of covers that spins, slows and stops
 * on one, weighted towards what they're keenest on. The pick's own art
 * then fills the screen, and they play it or spin again.
 *
 * It fills its parent, which is the ground it stands on: `dark relative
 * isolate bg-surface`, as the art goes behind everything else in there.
 */
const SpinStage = ({
    candidates,
    onPlay,
    saving = false,
    size,
    heading,
    headingId,
    onResult,
    extra,
}: SpinStageProps) => {
    const still = usePrefersReducedMotion();
    const [run, setRun] = useState<{
        id: number;
        picked: PickCandidate;
        landAt: number;
        reel: PickCandidate[];
        landed: boolean;
    } | null>(null);

    // The games it goes round: drawn again when what's in the draw
    // changes, and from the last pick when it's spun again.
    const order = useMemo(() => reelOrder(candidates), [candidates]);
    const idle = useMemo(() => goRound(order, REEL_IDLE), [order]);

    const only = candidates.length === 1 && !run ? candidates[0]! : null;
    const won = run?.landed ? run.picked : only;
    const spinning = !!run && !run.landed;

    const title = useRef<HTMLHeadingElement>(null);
    // The spin's own button has gone, so the game takes focus and is read.
    useEffect(() => {
        if (run?.landed) title.current?.focus();
    }, [run?.landed, run?.id]);

    const tell = useRef(onResult);
    useEffect(() => {
        tell.current = onResult;
    });
    useEffect(() => {
        tell.current?.(won);
    }, [won]);

    const spin = () => {
        // In the click itself: a phone only lets a page make a sound from
        // inside a tap.
        primeTicks();
        const last = run?.picked;
        const picked = pickGame(candidates, Math.random, last?.game.id);
        if (!picked) return;
        if (picked.game.artworkUrl) {
            // On its way while the reel turns, so it's there when it stops.
            new Image().src = igdbSized(picked.game.artworkUrl, "1080p");
        }
        setRun({
            id: (run?.id ?? 0) + 1,
            picked,
            ...reelTo(
                last ? reelOrder(candidates, Math.random, last) : order,
                picked
            ),
            landed: still,
        });
    };
    const landed = useCallback(
        () => setRun((r) => r && { ...r, landed: true }),
        []
    );

    const Heading = size === "page" ? "h1" : "h2";
    const listed = won?.sources.some((s) => s.kind === "list");

    return (
        <div
            className={cn(
                "dark flex h-full min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto text-content [--gap:12px] lg:[--gap:20px]",
                SIZES[size],
                WON
            )}
        >
            {won && <Flood game={won.game} />}
            <div
                className={cn(
                    "flex min-h-full shrink-0 flex-col items-center gap-6 pt-4 pb-5 lg:pb-8",
                    size === "popup" ? "lg:pt-0" : "lg:gap-8"
                )}
            >
                <Heading
                    key={won ? `won-${won.game.id}` : "ready"}
                    ref={title}
                    id={headingId}
                    tabIndex={-1}
                    className={cn(
                        // Padded, or the clamp cuts the tails off g and y.
                        "mt-auto -mb-1.5 line-clamp-3 px-6 pb-1.5 text-center font-display text-[1.75rem] leading-[1.1] font-semibold tracking-tight text-balance outline-none lg:text-title",
                        won && "animate-fade-up"
                    )}
                >
                    {won && !only
                        ? won.game.title
                        : only
                          ? "Play this one?"
                          : heading}
                </Heading>

                <div className="relative h-[calc(var(--w)*var(--won)*4/3)] w-full shrink-0">
                    <div
                        className={cn(
                            "transition-opacity duration-200",
                            won && "opacity-0"
                        )}
                    >
                        {!only && (
                            <PickReel
                                key={run?.id ?? 0}
                                reel={run?.reel ?? idle}
                                landAt={run ? run.landAt : null}
                                onLanded={landed}
                            />
                        )}
                    </div>
                    {won && (
                        <div
                            key={won.game.id}
                            className="absolute top-0 left-1/2 w-[calc(var(--w)*var(--won))] -translate-x-1/2"
                        >
                            <div className="relative animate-pick-pop overflow-hidden rounded-lg shadow-[0_30px_80px_rgb(0_0_0/0.7)]">
                                <GameCover
                                    coverUrl={won.game.coverUrl}
                                    title={won.game.title}
                                    sizes="300px"
                                    priority
                                    className="aspect-3/4 w-full bg-(--ink-800)"
                                />
                                <span
                                    aria-hidden
                                    className="absolute inset-0 animate-pick-shine bg-[linear-gradient(105deg,transparent_35%,rgb(255_255_255/0.28)_50%,transparent_65%)] motion-reduce:hidden"
                                />
                            </div>
                        </div>
                    )}
                </div>

                {won && (listed || won.hype !== null) && (
                    <div className="flex animate-fade-up flex-col items-center gap-2 px-6 text-center text-body-sm text-content-secondary">
                        {won.hype !== null && <HypeFlames hype={won.hype} />}
                        {listed && <p>{sourceLine(won.sources)}</p>}
                    </div>
                )}

                {extra && (!won || only) && (
                    <div
                        inert={spinning}
                        className={cn(
                            "w-full px-4 transition-opacity lg:order-2",
                            spinning && "opacity-40"
                        )}
                    >
                        {extra}
                    </div>
                )}

                <div className="mt-auto flex w-full flex-col gap-2 px-4 lg:order-1 lg:mt-0 lg:w-auto lg:flex-row-reverse lg:gap-4">
                    {won ? (
                        <>
                            <Button
                                size="lg"
                                onClick={() => onPlay(won)}
                                disabled={saving}
                                className="min-h-13 w-full lg:w-auto lg:min-w-52"
                            >
                                <Play
                                    size={18}
                                    fill="currentColor"
                                    aria-hidden
                                />
                                {saving ? "Adding…" : "Play this one"}
                            </Button>
                            {!only && candidates.length > 1 && (
                                <Button
                                    size="lg"
                                    variant="ghost"
                                    onClick={spin}
                                    disabled={saving}
                                    className="min-h-13 w-full lg:w-auto"
                                >
                                    <RotateCw size={17} aria-hidden />
                                    Spin again
                                </Button>
                            )}
                        </>
                    ) : (
                        <Button
                            size="lg"
                            onClick={spinning ? undefined : spin}
                            disabled={candidates.length === 0}
                            // Not disabled while it spins: it would drop
                            // the focus it holds.
                            aria-disabled={spinning || undefined}
                            className="min-h-13 w-full lg:w-auto lg:min-w-52"
                        >
                            <Dices size={20} aria-hidden />
                            Spin
                        </Button>
                    )}
                </div>
                {/* Centres it all on a wide screen, where the button isn't
                    at the foot. */}
                <span
                    aria-hidden
                    className={cn(
                        "mb-auto hidden lg:order-3 lg:block",
                        size === "popup" ? "-mt-6" : "-mt-8"
                    )}
                />
            </div>
            <p role="status" className="sr-only">
                {spinning ? "Spinning through your games" : ""}
            </p>
        </div>
    );
};

export default SpinStage;
