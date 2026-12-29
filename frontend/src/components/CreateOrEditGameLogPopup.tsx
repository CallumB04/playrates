import { useEffect, useRef, useState } from "react";
import type { RichTextDoc } from "@playrates/shared";
import { useGame } from "../hooks/queries/useGames";
import { useMyLogBundle } from "../hooks/queries/useGameLogs";
import LoadFailed from "./ui/LoadFailed";
import Popup from "./ui/Popup";
import Reveal from "./ui/Reveal";
import { TextSkeleton } from "./ui/Skeleton";
import ConfirmPopup from "./ui/ConfirmPopup";
import Button from "./ui/Button";
import ReviewEditor from "./gamelog/ReviewEditor";
import { usePlayedOn } from "./gamelog/usePlayedOn";
import { StatusPlates } from "./gamelog/StatusPlates";
import DeleteGameLogPopup from "./gamelog/DeleteGameLogPopup";
import CategoryRatingPopup from "./gamelog/CategoryRatingPopup";
import ExpandedReview from "./gamelog/ExpandedReview";
import LogDetails from "./gamelog/LogDetails";
import LogHeader from "./gamelog/LogHeader";
import LogPlatform from "./gamelog/LogPlatform";
import LogSection from "./gamelog/LogSection";
import { detailsLine, reviewLine } from "./gamelog/logSummary";
import LogTabStrip from "./gamelog/LogTabStrip";
import ReviewControls from "./gamelog/ReviewControls";
import ReviewCount from "./gamelog/ReviewCount";
import { fieldsFor, hasDetails } from "./gamelog/logEditorReducer";
import {
    hasChanges,
    isDirty,
    mustNameConsole,
    NEW_TAB,
    type LogTab,
} from "./gamelog/logTabs";
import { useLogTabs } from "./gamelog/useLogTabs";
import { useSaveLogs } from "./gamelog/useSaveLogs";
import {
    Maximize2,
    MessageSquareQuote,
    SlidersHorizontal,
    Trash2,
} from "lucide-react";
import { cn } from "../lib/cn";
import { formatRating } from "../lib/format";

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
    // One at a time, so what's open is always under the two of them.
    const [opened, setOpened] = useState<"review" | "details" | null>(
        focusReview ? "review" : null
    );
    const toggle = (section: "review" | "details") =>
        setOpened((was) => (was === section ? null : section));
    const [reviewExpanded, setReviewExpanded] = useState(false);
    /* The editor reads its starting text once, so it starts again from the
       draft after the expanded one has written to it. */
    const [reviewVersion, setReviewVersion] = useState(0);
    const [categoriesOpen, setCategoriesOpen] = useState(false);

    const savedCount = bundle?.logs.length ?? 0;
    const several = tabs.length > 1;

    // Only once hydrated: before that the form's height isn't final.
    useEffect(() => {
        if (!focusReview || !hydrated) return;
        reviewRef.current?.scrollIntoView?.({ block: "center" });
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
    // It takes the focus as it opens, which a change of tab shouldn't.
    const closeReview = () =>
        setOpened((was) => (was === "review" ? null : was));
    // Only a press on a tab clears what's wrong: Save moves to the tab with
    // the problem, and says it there.
    const pickTab = (key: string) => {
        clearProblem();
        closeReview();
        setActive(key);
    };
    const chooseSystem = (system: string) => {
        setConsoleError(null);
        setSystem(system);
    };
    const addOn = (system: string) => {
        clearProblem();
        closeReview();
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
        closeReview();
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
        onProblem: ({ about, message }) => {
            // Where it can be put right, not just said.
            if (about !== "status") {
                setOpened(about === "review" ? "review" : "details");
            }
            if (about === "console") setConsoleError(message);
            else setError(message);
        },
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

    const review = reviewLine(draft);
    const details = detailsLine(draft, consoleName);
    const sections = fields.has("review") || focusReview;
    const deleteLabel =
        several && consoleName
            ? `Delete ${consoleName} log`
            : "Delete this log";

    return (
        <Popup
            onClose={leave}
            canClose={canClose}
            titleId="log-editor-title"
            width="w-full sm:max-w-[880px]"
            long
            full
            hero={
                <LogHeader
                    titleId="log-editor-title"
                    game={game}
                    draft={draft}
                    dispatch={dispatch}
                    ready={hydrated}
                    otherRatings={otherRatings}
                    onAdvanced={() => setCategoriesOpen(true)}
                />
            }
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
                <>
                    {error && (
                        <p
                            role="alert"
                            className="mb-3 text-body-sm text-danger"
                        >
                            {error}
                        </p>
                    )}
                    <div className="flex items-center gap-3">
                        {deletable && (
                            <button
                                type="button"
                                aria-label={deleteLabel}
                                onClick={() => setConfirmingDelete(true)}
                                disabled={busy}
                                className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-sm border border-subtle text-label text-danger lift hover:bg-danger-subtle disabled:opacity-60 sm:-ml-3 sm:flex sm:w-auto sm:items-center sm:gap-2 sm:border-transparent sm:px-3"
                            >
                                <Trash2 size={18} aria-hidden />
                                <span className="hidden sm:inline">
                                    {deleteLabel}
                                </span>
                            </button>
                        )}
                        <Button
                            variant="secondary"
                            size="lg"
                            onClick={leave}
                            disabled={busy}
                            className="sm:ml-auto sm:w-32"
                        >
                            Cancel
                        </Button>
                        <Button
                            size="lg"
                            onClick={() => void save()}
                            disabled={busy || !hydrated}
                            className="flex-1 sm:w-52 sm:flex-none"
                        >
                            {busy
                                ? "Saving…"
                                : tabs.filter(isDirty).length > 1
                                  ? "Save all"
                                  : "Save entry"}
                        </Button>
                    </div>
                </>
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
            <div className={cn("flex flex-col gap-4", !hydrated && "hidden")}>
                {tab?.logId === null && savedCount > 0 && consoleError && (
                    <p role="alert" className="text-body-sm text-danger">
                        {consoleError}
                    </p>
                )}

                <StatusPlates
                    value={draft.status}
                    onChange={(value) => {
                        setError(null);
                        dispatch({ type: "status", value });
                    }}
                    playedStatus={draft.playedStatus}
                    onPlayedStatusChange={(value) =>
                        dispatch({ type: "playedStatus", value })
                    }
                />

                {platformHere && (
                    <div className="sm:max-w-sm">
                        <LogPlatform value={draft.system} {...platformHere} />
                    </div>
                )}

                {sections && (
                    <div ref={reviewRef}>
                        <div
                            className={cn(
                                "grid gap-2 sm:gap-3",
                                hasDetails(draft.status) && "grid-cols-2"
                            )}
                        >
                            <LogSection
                                controls="log-review"
                                icon={MessageSquareQuote}
                                title={review ? "Your review" : "Review"}
                                summary={review ?? "What did you think of it?"}
                                filled={!!review}
                                open={opened === "review"}
                                onToggle={() => toggle("review")}
                            />
                            {hasDetails(draft.status) && (
                                <LogSection
                                    controls="log-details"
                                    icon={SlidersHorizontal}
                                    title="Details"
                                    summary={
                                        details ??
                                        (platform
                                            ? "Hours, dates, platform"
                                            : "Hours, dates, achievements")
                                    }
                                    filled={!!details}
                                    open={opened === "details"}
                                    onToggle={() => toggle("details")}
                                />
                            )}
                        </div>
                        <Reveal id="log-review" open={opened === "review"} seek>
                            <div className="pt-4">
                                <div className="mb-3 flex items-center gap-x-3.5">
                                    <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                                        {reviewControls}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setReviewExpanded(true)}
                                        aria-label="Expand review"
                                        title="Expand review"
                                        className="relative flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-content-muted lift before:absolute before:-inset-2.5 before:content-[''] hover:bg-surface-hover hover:text-content"
                                    >
                                        <Maximize2 size={14} aria-hidden />
                                    </button>
                                </div>
                                <ReviewEditor
                                    key={`${hydrated}:${active}:${reviewVersion}`}
                                    label="Review"
                                    initial={draft.reviewDoc}
                                    onChange={setReviewDoc}
                                    placeholder={reviewPlaceholder}
                                    autoFocus={hydrated && error === null}
                                />
                                <ReviewCount draft={draft} />
                            </div>
                        </Reveal>
                        {hasDetails(draft.status) && (
                            <Reveal
                                id="log-details"
                                open={opened === "details"}
                                seek
                            >
                                <div className="pt-4">
                                    <LogDetails
                                        draft={draft}
                                        dispatch={dispatch}
                                        platform={platform}
                                    />
                                </div>
                            </Reveal>
                        )}
                    </div>
                )}
            </div>

            {reviewExpanded && (
                <ExpandedReview
                    gameTitle={game?.title}
                    value={draft.reviewDoc}
                    onChange={setReviewDoc}
                    placeholder={reviewPlaceholder}
                    controls={reviewControls}
                    count={<ReviewCount draft={draft} />}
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
