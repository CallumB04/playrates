import { useEffect, useRef, useState } from "react";
import type { RichTextDoc } from "@playrates/shared";
import { useGame } from "../hooks/queries/useGames";
import { useMyLogBundle } from "../hooks/queries/useGameLogs";
import LoadFailed from "./ui/LoadFailed";
import Popup from "./ui/Popup";
import { TextSkeleton } from "./ui/Skeleton";
import ConfirmPopup from "./ui/ConfirmPopup";
import Button from "./ui/Button";
import ReviewEditor from "./gamelog/ReviewEditor";
import RatingMeter from "./ui/RatingMeter";
import HypeMeter from "./gamelog/HypeMeter";
import { usePlayedOn } from "./gamelog/usePlayedOn";
import { StatusPlates } from "./gamelog/StatusPlates";
import DeleteGameLogPopup from "./gamelog/DeleteGameLogPopup";
import CategoryRatingPopup from "./gamelog/CategoryRatingPopup";
import ExpandedReview from "./gamelog/ExpandedReview";
import LogDetails from "./gamelog/LogDetails";
import LogPlatform from "./gamelog/LogPlatform";
import LogTabStrip from "./gamelog/LogTabStrip";
import ReviewControls from "./gamelog/ReviewControls";
import {
    fieldsFor,
    filledDetails,
    hasDetails,
} from "./gamelog/logEditorReducer";
import {
    hasChanges,
    isDirty,
    mustNameConsole,
    NEW_TAB,
    type LogTab,
} from "./gamelog/logTabs";
import { useLogTabs } from "./gamelog/useLogTabs";
import { useSaveLogs } from "./gamelog/useSaveLogs";
import { ChevronRight, Maximize2 } from "lucide-react";
import { cn } from "../lib/cn";
import { formatRating, releaseYear } from "../lib/format";

interface CreateOrEditGameLogPopupProps {
    gameId: number;
    /** The log to open on. null opens a new one on another console; left
     *  out, the log that speaks for the game, or a new one if it has none. */
    logId?: number | null;
    /** Opened from a review control, so open on the review field. */
    focusReview?: boolean;
    onClose: () => void;
}

/**
 * The log editor, with a tab for each console the game is logged on and a
 * "+" for another. Each tab keeps its own changes, and Save writes every tab
 * that has any.
 */
const CreateOrEditGameLogPopup = ({
    gameId,
    logId,
    focusReview = false,
    onClose,
}: CreateOrEditGameLogPopupProps) => {
    const reviewRef = useRef<HTMLDivElement>(null);
    const playedOn = usePlayedOn();

    const { data: game } = useGame(gameId);

    /* Fetched rather than handed in: opened from a rail or a tile there is
       only a game id to hand, and hydrating from nothing put every existing
       log back to "played" on save. */
    const {
        data: bundle,
        isError,
        fetchStatus,
        refetch,
    } = useMyLogBundle(gameId);
    /* An older copy is shown while a new one loads, but not here: the form
       is filled in once, so a game just moved to the wishlist opened as
       Backlog, and choosing Backlog again saved nothing. */
    const current = fetchStatus === "idle" && !isError ? bundle : undefined;

    const {
        tabs,
        setTabs,
        active,
        setActive,
        hydrated,
        tab,
        draft,
        dispatch,
        taken,
        available,
        free,
        setSystem,
        addTab,
        removeTab,
    } = useLogTabs({ bundle: current, logId, game });
    // Nothing to fill in or save until what's logged is known.
    const failed = isError && fetchStatus === "idle" && !hydrated;
    const [error, setError] = useState<string | null>(null);
    const [consoleError, setConsoleError] = useState<string | null>(null);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [confirmingDiscard, setConfirmingDiscard] = useState(false);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [reviewExpanded, setReviewExpanded] = useState(false);
    /* The editor reads its starting text once, so it starts again from the
       draft after the expanded one has written to it. */
    const [reviewVersion, setReviewVersion] = useState(0);
    const [categoriesOpen, setCategoriesOpen] = useState(false);

    const savedCount = bundle?.logs.length ?? 0;
    const several = tabs.length > 1;

    // A tab that already has details opens with them showing.
    useEffect(() => {
        setDetailsOpen(!!tab?.original && filledDetails(tab.original) > 0);
        // Only on moving between tabs, not on every keystroke in one.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, hydrated]);

    // Only once hydrated: before that the form's height isn't final.
    useEffect(() => {
        if (!focusReview || !hydrated) return;
        reviewRef.current?.scrollIntoView({ block: "center" });
    }, [focusReview, hydrated]);

    const nameOf = (t: LogTab) =>
        playedOn({
            system: t.draft.system || null,
            platform: t.draft.platform || null,
        }).name;
    const consoleName = tab ? nameOf(tab) : null;

    const clearProblem = () => {
        setError(null);
        setConsoleError(null);
    };
    // Only a press on a tab clears what's wrong: Save moves to the tab with
    // the problem, and says it there.
    const pickTab = (key: string) => {
        clearProblem();
        setActive(key);
    };
    const chooseSystem = (system: string) => {
        setConsoleError(null);
        setSystem(system);
    };
    const addOn = (system: string) => {
        clearProblem();
        addTab(system);
    };
    // Every way out but Save asks first: a stray Escape or swipe lost
    // whole reviews.
    const canClose = () => {
        if (!tabs.some(hasChanges)) return true;
        setConfirmingDiscard(true);
        return false;
    };
    const leave = () => {
        if (canClose()) onClose();
    };
    const dropTab = (key: string) => {
        clearProblem();
        if (!removeTab(key)) onClose();
    };

    // What the rest of your logs of it scored, to rate this one against.
    const otherRatings = tabs
        .filter((t) => t.key !== active && t.draft.rating !== null)
        .map((t) => {
            const name = nameOf(t);
            return `${formatRating(t.draft.rating)}${name ? ` on ${name}` : ""}`;
        });

    const fields = fieldsFor(draft.status);
    const { save, busy } = useSaveLogs({
        gameId,
        game,
        tabs,
        setTabs,
        setActive,
        savedCount,
        nameOf,
        setError,
        setConsoleError,
        onClose,
    });

    const deletable =
        tab &&
        tab.logId !== null &&
        bundle?.logs.find((l) => l.id === tab.logId);

    const setReviewDoc = (value: RichTextDoc) =>
        dispatch({ type: "review", value });
    const reviewPlaceholder =
        several && consoleName
            ? `Your review of the ${consoleName} version`
            : "Write your review";
    const reviewControls = <ReviewControls draft={draft} dispatch={dispatch} />;

    // "+" has asked for a new log's already.
    const platform =
        tab?.logId === null && savedCount > 0
            ? null
            : {
                  systems: available.filter((s) => !taken.includes(s.slug)),
                  required: !!tab && mustNameConsole(tab, tabs),
                  onChange: chooseSystem,
                  error: consoleError,
              };

    // A log with details has its platform among them, further down.
    const platformHere = hasDetails(draft.status) ? null : platform;

    const year = game?.releaseDate ? releaseYear(game.releaseDate) : null;

    return (
        <Popup
            onClose={leave}
            canClose={canClose}
            titleId="log-editor-title"
            width="w-full sm:max-w-[880px]"
            long
            title={game?.title ?? "…"}
            eyebrow={year}
            art={game?.artworkUrl}
            cover={game?.coverUrl}
            tabs={
                hydrated &&
                savedCount > 0 && (
                    <LogTabStrip
                        tabs={tabs}
                        active={active}
                        onPick={pickTab}
                        onDiscardNew={() => dropTab(NEW_TAB)}
                        free={free}
                        openAdd={logId === null}
                        onAdd={addOn}
                    />
                )
            }
            footer={
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {deletable && (
                        <button
                            type="button"
                            onClick={() => setConfirmingDelete(true)}
                            disabled={busy}
                            className="min-h-11 text-label text-danger lift hover:underline disabled:opacity-60 sm:min-h-0"
                        >
                            {several && consoleName
                                ? `Delete ${consoleName} log`
                                : "Delete this log"}
                        </button>
                    )}
                    <div className="flex w-full gap-2.5 sm:ml-auto sm:w-auto">
                        <Button
                            variant="secondary"
                            onClick={leave}
                            disabled={busy}
                            className="flex-1 sm:flex-none"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={() => void save()}
                            disabled={busy || !hydrated}
                            className="flex-1 sm:flex-none"
                        >
                            {busy
                                ? "Saving…"
                                : tabs.filter(isDirty).length > 1
                                  ? "Save all"
                                  : "Save entry"}
                        </Button>
                    </div>
                </div>
            }
        >
            {failed ? (
                <LoadFailed
                    title="Your log didn’t load"
                    onRetry={() => void refetch()}
                />
            ) : (
                !hydrated && (
                    <div aria-busy>
                        <TextSkeleton lines={6} />
                    </div>
                )
            )}
            <div className={cn("flex flex-col gap-5", !hydrated && "hidden")}>
                {tab?.logId === null && savedCount > 0 && consoleError && (
                    <p role="alert" className="text-body-sm text-danger">
                        {consoleError}
                    </p>
                )}

                <StatusPlates
                    value={draft.status}
                    onChange={(value) => dispatch({ type: "status", value })}
                    playedStatus={draft.playedStatus}
                    onPlayedStatusChange={(value) =>
                        dispatch({ type: "playedStatus", value })
                    }
                />

                {fields.has("rating") && (
                    <div className="rounded-md border border-subtle bg-surface-sunken/50 px-5 py-4">
                        <RatingMeter
                            value={draft.rating}
                            onChange={(value) =>
                                dispatch({ type: "rating", value })
                            }
                            label="Your rating"
                            aside={
                                <button
                                    type="button"
                                    onClick={() => setCategoriesOpen(true)}
                                    className={cn(
                                        "group/advanced relative inline-flex cursor-pointer items-center gap-0.5 text-label-sm before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] hover:text-brand-text",
                                        draft.breakdown
                                            ? "text-brand-text"
                                            : "text-content-muted"
                                    )}
                                >
                                    {draft.breakdown
                                        ? "Edit advanced ratings"
                                        : "Add advanced ratings"}
                                    <ChevronRight
                                        size={13}
                                        aria-hidden
                                        className="transition-transform group-hover/advanced:translate-x-0.5"
                                    />
                                </button>
                            }
                        />
                        {otherRatings.length > 0 && (
                            <p className="mt-2 text-label-sm text-content-muted">
                                You gave it {otherRatings.join(", ")}
                            </p>
                        )}
                    </div>
                )}

                {/* One row from md, where neither fills one alone. */}
                {(platformHere || fields.has("hype")) && (
                    <div
                        className={cn(
                            "flex flex-col gap-5",
                            platformHere &&
                                fields.has("hype") &&
                                "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-4"
                        )}
                    >
                        {platformHere && (
                            <LogPlatform
                                value={draft.system}
                                {...platformHere}
                            />
                        )}
                        {fields.has("hype") && (
                            <HypeMeter
                                value={draft.hype}
                                gameTitle={game?.title}
                                onChange={(value) =>
                                    dispatch({ type: "hype", value })
                                }
                                inRow={!!platformHere}
                            />
                        )}
                    </div>
                )}

                {(fields.has("review") || focusReview) && (
                    <div>
                        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
                            <span className="text-label text-content-muted">
                                Review (optional)
                            </span>
                            <div className="flex flex-wrap items-center gap-3.5">
                                {reviewControls}
                                <button
                                    type="button"
                                    onClick={() => setReviewExpanded(true)}
                                    aria-label="Expand review"
                                    title="Expand review"
                                    className="relative flex size-6 cursor-pointer items-center justify-center rounded-sm text-content-muted lift before:absolute before:-inset-2.5 before:content-[''] hover:bg-surface-hover hover:text-content"
                                >
                                    <Maximize2 size={14} aria-hidden />
                                </button>
                            </div>
                        </div>
                        <div ref={reviewRef}>
                            <ReviewEditor
                                key={`${hydrated}:${active}:${reviewVersion}`}
                                label="Review"
                                initial={draft.reviewDoc}
                                onChange={setReviewDoc}
                                placeholder={reviewPlaceholder}
                                autoFocus={focusReview && hydrated}
                            />
                        </div>
                    </div>
                )}

                {hasDetails(draft.status) && (
                    <LogDetails
                        draft={draft}
                        dispatch={dispatch}
                        open={detailsOpen}
                        onToggle={() => setDetailsOpen((open) => !open)}
                        platform={platform}
                    />
                )}

                {error && (
                    <p role="alert" className="text-body-sm text-danger">
                        {error}
                    </p>
                )}
            </div>

            {reviewExpanded && (
                <ExpandedReview
                    gameTitle={game?.title}
                    value={draft.reviewDoc}
                    onChange={setReviewDoc}
                    placeholder={reviewPlaceholder}
                    controls={reviewControls}
                    onClose={() => {
                        setReviewExpanded(false);
                        setReviewVersion((v) => v + 1);
                    }}
                />
            )}

            {/* Deleting takes the rating, the hours and the review with it, so
                it asks first — the same dialog the profile uses. */}
            {categoriesOpen && (
                <CategoryRatingPopup
                    gameTitle={game?.title}
                    art={game?.artworkUrl}
                    cover={game?.coverUrl}
                    initial={draft.breakdown}
                    current={draft.rating}
                    onSave={(value, rating) => {
                        dispatch({ type: "breakdown", value, rating });
                        setCategoriesOpen(false);
                    }}
                    onClose={() => setCategoriesOpen(false)}
                />
            )}
            {confirmingDiscard && (
                <ConfirmPopup
                    title="Discard your changes?"
                    body={`What you’ve changed in your log of ${game?.title ?? "this game"} won’t be saved.`}
                    confirmLabel="Discard"
                    cancelLabel="Keep editing"
                    onConfirm={onClose}
                    onClose={() => setConfirmingDiscard(false)}
                />
            )}
            {confirmingDelete && deletable && (
                <DeleteGameLogPopup
                    log={deletable}
                    gameTitle={game?.title}
                    othersCount={savedCount - 1}
                    closePopup={() => setConfirmingDelete(false)}
                    onDeleted={() => {
                        setConfirmingDelete(false);
                        dropTab(active);
                    }}
                />
            )}
        </Popup>
    );
};

export default CreateOrEditGameLogPopup;
