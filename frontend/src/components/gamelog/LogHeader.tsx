import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { igdbSized, type Game } from "@playrates/shared";
import GameCover from "../game/GameCover";
import RatingBadge from "../ui/RatingBadge";
import RatingMeter from "../ui/RatingMeter";
import { cn } from "../../lib/cn";
import { hasWideArt } from "../../lib/wideArt";
import HypeMeter from "./HypeMeter";
import { fieldsFor, type LogAction, type LogDraft } from "./logEditorReducer";

const QUIET =
    "relative inline-flex cursor-pointer items-center gap-1 rounded-sm text-body-sm text-white/80 before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

interface LogHeaderProps {
    titleId: string;
    game: Game | undefined;
    draft: LogDraft;
    dispatch: (action: LogAction) => void;
    /** False until what's logged is known, with nothing to rate yet. */
    ready: boolean;
    /** What their other logs of it scored: "8.5 on PS5". */
    otherRatings: string[];
    onAdvanced: () => void;
}

/** The top of the log editor: the game over its own art, and the one thing
 *  most came to say about it. A rating for a game played, flames for one on
 *  the backlog. */
const LogHeader = ({
    titleId,
    game,
    draft,
    dispatch,
    ready,
    otherRatings,
    onAdvanced,
}: LogHeaderProps) => {
    const [hover, setHover] = useState<number | null>(null);
    const fields = fieldsFor(draft.status);
    const rates = ready && fields.has("rating");
    const hypes = ready && fields.has("hype");
    const title = game?.title ?? "…";
    const wide = !!game && hasWideArt(game);
    const art = wide ? game.artworkUrl : game?.coverUrl;

    return (
        <header className="dark relative isolate flex min-h-[316px] flex-col justify-end overflow-hidden bg-surface-raised px-5 pt-10 pb-4 text-content sm:min-h-[316px] sm:px-7 sm:pt-14 sm:pb-6 [@media(min-height:740px)]:max-sm:min-h-[352px] [@media(min-height:800px)]:sm:min-h-[380px] [@media(min-height:800px)]:sm:pt-20">
            {art && (
                <img
                    src={igdbSized(art, wide ? "1080p" : "cover_big")}
                    alt=""
                    className={cn(
                        "absolute inset-0 -z-20 size-full object-cover object-[50%_25%]",
                        // A cover is too narrow to fill it crisply.
                        !wide && "scale-125 blur-2xl"
                    )}
                />
            )}
            <span
                aria-hidden
                className="absolute inset-0 -z-10 bg-linear-to-t from-(--ink-900) via-(--ink-900)/72 to-(--ink-900)/15"
            />
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-4 gap-y-4 sm:grid-rows-[1fr_auto] sm:gap-x-8">
                <GameCover
                    coverUrl={game?.coverUrl ?? null}
                    title=""
                    priority
                    sizes="200px"
                    className="aspect-3/4 w-[104px] rounded-md shadow-[0_18px_44px_rgb(0_0_0/0.5)] sm:row-span-2 sm:w-[176px] sm:rounded-lg"
                />
                <div className="min-w-0">
                    <h2
                        id={titleId}
                        className="line-clamp-3 pb-1 font-display text-section leading-tight font-semibold text-balance sm:line-clamp-2 sm:text-title sm:leading-[1.15]"
                    >
                        {title}
                    </h2>
                    {rates && (
                        <p className="mt-2">
                            <RatingBadge
                                value={hover ?? draft.rating}
                                size="hero"
                                className="max-sm:text-[40px]!"
                            />
                        </p>
                    )}
                    {hypes && (
                        <p className="mt-2 text-body text-white/85">
                            How hyped are you?
                        </p>
                    )}
                </div>
                {(rates || hypes) && (
                    <div className="col-span-2 sm:col-span-1 sm:col-start-2">
                        {rates ? (
                            <RatingMeter
                                onArt
                                label="Your rating"
                                value={draft.rating}
                                onChange={(value) =>
                                    dispatch({ type: "rating", value })
                                }
                                onHover={setHover}
                            />
                        ) : (
                            <HypeMeter
                                value={draft.hype}
                                gameTitle={game?.title}
                                onChange={(value) =>
                                    dispatch({ type: "hype", value })
                                }
                            />
                        )}
                        <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-5 gap-y-3">
                            {rates && (
                                <button
                                    type="button"
                                    onClick={onAdvanced}
                                    className={QUIET}
                                >
                                    {draft.breakdown
                                        ? "Edit advanced ratings"
                                        : "Add advanced ratings"}
                                    <ChevronRight size={14} aria-hidden />
                                </button>
                            )}
                            {rates && otherRatings.length > 0 && (
                                <p className="order-last w-full text-body-sm text-white/70 sm:order-none sm:w-auto">
                                    You gave it {otherRatings.join(", ")}
                                </p>
                            )}
                            {(rates ? draft.rating : draft.hype) !== null && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        dispatch({
                                            type: rates ? "rating" : "hype",
                                            value: null,
                                        })
                                    }
                                    className={cn(QUIET, "ml-auto")}
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
};

export default LogHeader;
