import { useEffect, useMemo, useRef, useState } from "react";
import {
    headlineOf,
    REVIEW_MAX_CHARS,
    type GameLog,
    type RichTextDoc,
} from "@playrates/shared";
import { ApiError } from "../api";
import { useGame, usePlatformSystems } from "../hooks/queries/useGames";
import {
    useLogMutations,
    useMyGameLogIds,
    useMyLogBundle,
} from "../hooks/queries/useGameLogs";
import { logMilestone } from "../lib/logMilestone";
import { shareMoment } from "../lib/shareMoment";
import { useAuth } from "../contexts/AuthContext";
import { finishedMoment, shelfMoment } from "./share/shareText";
import { readLastSystem, writeLastSystem } from "../lib/drafts";
import { useNotify } from "../contexts/NotificationContext";
import { OFFER_DWELL_MS } from "../contexts/notificationQueue";
import LoadFailed from "./ui/LoadFailed";
import Popup from "./ui/Popup";
import { TextSkeleton } from "./ui/Skeleton";
import ConfirmPopup from "./ui/ConfirmPopup";
import Button from "./ui/Button";
import Toggle from "./ui/Toggle";
import Field from "./ui/Field";
import { Input, NumberInput } from "./ui/Input";
import ReviewEditor from "./gamelog/ReviewEditor";
import RatingMeter from "./ui/RatingMeter";
import HypeMeter from "./gamelog/HypeMeter";
import Dropdown from "./ui/Dropdown";
import { systemOptions } from "../lib/platformIcons";
import { familyOf, systemsForGame } from "../lib/gameSystems";
import { usePlayedOn } from "./gamelog/usePlayedOn";
import { StatusPlates } from "./gamelog/StatusPlates";
import Progress from "./ui/Progress";
import DeleteGameLogPopup from "./gamelog/DeleteGameLogPopup";
import CategoryRatingPopup from "./gamelog/CategoryRatingPopup";
import TodayButton from "./gamelog/TodayButton";
import ExpandedReview from "./gamelog/ExpandedReview";
import {
    achievementFraction,
    fieldsFor,
    filledDetails,
    HOURS_HINT,
    logReducer,
    reviewLength,
    toGameLogInput,
    toReviewInput,
    unreadableHours,
    validateDraft,
    type LogAction,
} from "./gamelog/logEditorReducer";
import {
    addPlatform,
    hasChanges,
    isDirty,
    NEW_TAB,
    justFinished,
    needsConsole,
    newTab,
    savedTab,
    startingTab,
    tabForLog,
    takenBy,
    type LogTab,
} from "./gamelog/logTabs";
import { ChevronDown, ChevronRight, Maximize2, Plus, X } from "lucide-react";
import { cn } from "../lib/cn";
import { formatPercent, formatRating, releaseYear } from "../lib/format";
import { completionTone } from "../lib/completionTone";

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
 * that has any. The review is a separate resource with no transaction between
 * the two, so a log saves first and a failed review is reported on its own.
 */
const CreateOrEditGameLogPopup = ({
    gameId,
    logId,
    focusReview = false,
    onClose,
}: CreateOrEditGameLogPopupProps) => {
    const notify = useNotify();
    const reviewRef = useRef<HTMLDivElement>(null);
    const playedOn = usePlayedOn();

    const { data: game } = useGame(gameId);
    const { user } = useAuth();
    const { data: systems } = usePlatformSystems();
    const mutations = useLogMutations();
    // How many games are logged before this one, for a milestone.
    const { data: loggedIds } = useMyGameLogIds();

    /* Fetched rather than handed in: opened from a rail or a tile there is
       only a game id to hand, and hydrating from nothing put every existing
       log back to "played" on save. */
    const { data: bundle, isError, refetch } = useMyLogBundle(gameId);
    // Nothing to fill in or save until what's logged is known.
    const failed = isError && !bundle;

    const [tabs, setTabs] = useState<LogTab[]>([]);
    const [active, setActive] = useState<string>(NEW_TAB);
    const [hydrated, setHydrated] = useState(false);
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

    useEffect(() => {
        if (hydrated || !bundle) return;
        const initial = bundle.logs.map(tabForLog);
        /* Another platform for a game already logged starts at "+", which
           asks which one; the first log starts on a blank one. */
        if (initial.length === 0) initial.push(newTab());
        setTabs(initial);
        setActive(
            startingTab(
                initial,
                initial.length > 0 && logId === null ? undefined : logId,
                headlineOf(bundle.logs)?.id
            )
        );
        setHydrated(true);
    }, [hydrated, bundle, logId]);

    const tab = tabs.find((t) => t.key === active);
    const draft = tab?.draft ?? newTab().draft;
    const dispatch = (action: LogAction) =>
        setTabs((all) =>
            all.map((t) =>
                t.key === active
                    ? { ...t, draft: logReducer(t.draft, action) }
                    : t
            )
        );
    const savedCount = bundle?.logs.length ?? 0;
    const several = tabs.length > 1;
    const taken = takenBy(tabs, active);

    // A tab that already has details opens with them showing.
    useEffect(() => {
        setError(null);
        setConsoleError(null);
        setDetailsOpen(!!tab?.original && filledDetails(tab.original) > 0);
        // Only on moving between tabs, not on every keystroke in one.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, hydrated]);

    // Only once hydrated: before that the form's height isn't final.
    useEffect(() => {
        if (!focusReview || !hydrated) return;
        reviewRef.current?.scrollIntoView({ block: "center" });
    }, [focusReview, hydrated]);

    // Only what this game is actually on: the full list runs to every machine
    // in the catalogue, which is not something anyone should scroll.
    const available = useMemo(
        () => systemsForGame(systems ?? [], game?.systems ?? [], draft.system),
        [systems, game?.systems, draft.system]
    );
    const free = useMemo(
        () =>
            systemsForGame(systems ?? [], game?.systems ?? []).filter(
                (s) => !tabs.some((t) => t.draft.system === s.slug)
            ),
        [systems, game?.systems, tabs]
    );

    /* A new log starts on the machine the last one was saved on, when this
       game is on it and no other tab has it: most people play on one or two,
       and choosing it every time is work the site can do. */
    const [presetFor, setPresetFor] = useState<string | null>(null);
    useEffect(() => {
        if (!hydrated || !tab || tab.logId !== null || draft.system) return;
        if (presetFor === tab.key || !game || !systems) return;
        setPresetFor(tab.key);
        const last = readLastSystem();
        if (!last || taken.includes(last)) return;
        if (!available.some((s) => s.slug === last)) return;
        dispatch({
            type: "system",
            value: last,
            platform: familyOf(available, last) ?? "",
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hydrated, tab?.key, draft.system, game, systems]);

    const chooseSystem = (value: string) => {
        setConsoleError(null);
        dispatch({
            type: "system",
            value,
            platform: familyOf(available, value) ?? "",
        });
    };

    const nameOf = (t: LogTab) =>
        playedOn({
            system: t.draft.system || null,
            platform: t.draft.platform || null,
        }).name;
    const consoleName = tab ? nameOf(tab) : null;

    /* "+" asks which console, then opens a log on it, or names the log
       that has none. One new log at a time: choosing again while it's open
       moves that one instead. */
    const addOn = (slug: string) => {
        setConsoleError(null);
        const next = addPlatform(tabs, {
            system: slug,
            platform: familyOf(systems ?? [], slug) ?? "",
        });
        setTabs(next.tabs);
        setActive(next.active);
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
    const discardNewTab = () => {
        const rest = tabs.filter((t) => t.key !== NEW_TAB);
        if (rest.length === 0) return onClose();
        setTabs(rest);
        setActive(rest[0]!.key);
    };

    // What the rest of your logs of it scored, to rate this one against.
    const otherRatings = tabs
        .filter((t) => t.key !== active && t.draft.rating !== null)
        .map((t) => {
            const name = nameOf(t);
            return `${formatRating(t.draft.rating)}${name ? ` on ${name}` : ""}`;
        });

    const progress = useMemo(() => achievementFraction(draft), [draft]);
    const fields = fieldsFor(draft.status);
    const filled = filledDetails(draft);
    const busy =
        mutations.create.isPending ||
        mutations.update.isPending ||
        mutations.saveReview.isPending ||
        mutations.removeReview.isPending;

    const handleSave = async () => {
        const pending = tabs.filter(isDirty);
        if (pending.length === 0) return onClose();

        // Every tab checks out before anything is written.
        for (const t of pending) {
            if (needsConsole(t, tabs)) {
                setActive(t.key);
                setConsoleError("Pick the platform this log is for.");
                return;
            }
            const problem = validateDraft(t.draft);
            if (problem) {
                setActive(t.key);
                setError(problem);
                return;
            }
        }

        let next = tabs;
        let created = false;
        for (const t of pending) {
            const input = toGameLogInput(t.draft);
            let saved: GameLog;
            try {
                saved =
                    t.logId !== null
                        ? await mutations.update.mutateAsync({
                              logId: t.logId,
                              input,
                          })
                        : await mutations.create.mutateAsync({
                              gameId,
                              ...input,
                          });
            } catch (failure) {
                // What did save stays saved; this tab is left to fix.
                setTabs(next);
                setActive(t.key);
                if (
                    failure instanceof ApiError &&
                    failure.code === "platform_taken"
                ) {
                    setConsoleError(
                        `You’ve already logged this on ${nameOf(t) ?? "that platform"}.`
                    );
                } else {
                    notify("Couldn’t save that entry", "error");
                }
                return;
            }
            created ||= t.logId === null;
            if (t.draft.system) writeLastSystem(t.draft.system);

            const review = toReviewInput(t.draft);
            try {
                if (review) {
                    await mutations.saveReview.mutateAsync({
                        logId: saved.id,
                        input: review,
                    });
                } else if (t.hadReview) {
                    await mutations.removeReview.mutateAsync(saved.id);
                }
            } catch {
                // The log did save, so don't imply a blanket failure. Critical
                // because the note is the part the user wrote by hand: they
                // have to see this, not catch it out of the corner of an eye.
                notify(
                    "Entry saved, but your note didn’t send",
                    "error",
                    "critical"
                );
                // Open still, with the review as written, to send again.
                const kept = savedTab(t, saved.id, false);
                setTabs(next.map((x) => (x.key === t.key ? kept : x)));
                setActive(kept.key);
                return;
            }
            next = next.map((x) =>
                x.key === t.key ? savedTab(x, saved.id, true) : x
            );
        }

        // A new game that lands on a milestone says so: the moment people
        // remember a site by. Another console of a game already logged isn't
        // a new game, and ordinary saves stay plain.
        const count = (loggedIds?.length ?? 0) + 1;
        const milestone =
            savedCount === 0 && created ? logMilestone(count) : null;
        const only = pending.length === 1 ? pending[0]! : null;
        // Finishing a game, or a shelf reaching a round number, is the
        // moment someone might tell their friends; anything else isn't.
        const finished = justFinished(pending);
        const share =
            !user || !game
                ? undefined
                : milestone
                  ? {
                        label: "Share",
                        dwell: OFFER_DWELL_MS,
                        onClick: () =>
                            shareMoment(shelfMoment(user.username, count)),
                    }
                  : finished
                    ? {
                          label: "Share",
                          dwell: OFFER_DWELL_MS,
                          onClick: () =>
                              shareMoment(
                                  finishedMoment(
                                      user.username,
                                      game,
                                      finished.draft.rating,
                                      finished.draft.playedStatus === "mastered"
                                  )
                              ),
                      }
                    : undefined;
        notify(
            milestone ??
                (!only
                    ? "Logs updated"
                    : only.logId !== null
                      ? "Entry updated"
                      : savedCount > 0
                        ? `Added ${nameOf(only) ?? "another platform"} to your logs`
                        : "Entry saved"),
            "success",
            undefined,
            share
        );
        onClose();
    };

    const deletable =
        tab &&
        tab.logId !== null &&
        bundle?.logs.find((l) => l.id === tab.logId);

    const setReviewDoc = (value: RichTextDoc) =>
        dispatch({ type: "review", value });
    const length = reviewLength(draft);
    const reviewPlaceholder =
        several && consoleName
            ? `Your review of the ${consoleName} version`
            : "Write your review";
    const reviewControls = (
        <>
            <Toggle
                checked={draft.reviewSpoilers}
                onChange={(value) =>
                    dispatch({ type: "set", field: "reviewSpoilers", value })
                }
                label="Spoilers"
            />
            <Toggle
                checked={draft.reviewIsPublic}
                onChange={(value) =>
                    dispatch({ type: "set", field: "reviewIsPublic", value })
                }
                label={draft.reviewIsPublic ? "Public" : "Private"}
            />
            <span
                className={cn(
                    "text-label-sm tabular-nums",
                    length > REVIEW_MAX_CHARS
                        ? "text-danger"
                        : "text-content-muted"
                )}
            >
                {length} / {REVIEW_MAX_CHARS}
            </span>
        </>
    );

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
                savedCount > 0 && (
                    /* A tab per console, like the shelves on a game page:
                           scrolls inside itself on a phone rather than pushing
                           the page sideways. */
                    <div className="-mx-5 mt-3 -mb-px flex items-end gap-1 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
                        <div
                            role="tablist"
                            aria-label="Your logs of this game"
                            className="flex items-end gap-1"
                        >
                            {tabs.map((t) => {
                                const selected = t.key === active;
                                const on = playedOn({
                                    system: t.draft.system || null,
                                    platform: t.draft.platform || null,
                                });
                                const Mark = on.Icon;
                                const name =
                                    on.name ??
                                    (t.logId === null
                                        ? "New platform"
                                        : "No platform");
                                return (
                                    <span
                                        key={t.key}
                                        className={cn(
                                            "flex shrink-0 items-center border-b-2",
                                            selected
                                                ? "border-brand"
                                                : "border-transparent"
                                        )}
                                    >
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={selected}
                                            onClick={() => setActive(t.key)}
                                            className={cn(
                                                "flex min-h-11 cursor-pointer items-center gap-1.5 px-3 text-label whitespace-nowrap lift",
                                                selected
                                                    ? "text-content"
                                                    : "text-content-muted hover:text-content"
                                            )}
                                        >
                                            {on.name && (
                                                <Mark
                                                    size={14}
                                                    aria-hidden
                                                    className="shrink-0"
                                                />
                                            )}
                                            {name}
                                            {isDirty(t) && t.logId !== null && (
                                                <span
                                                    aria-label="unsaved changes"
                                                    className="size-1.5 rounded-full bg-brand"
                                                />
                                            )}
                                        </button>
                                        {t.key === NEW_TAB && (
                                            <button
                                                type="button"
                                                onClick={discardNewTab}
                                                aria-label="Discard this log"
                                                className="relative -ml-1 flex size-6 cursor-pointer items-center justify-center rounded-sm text-content-muted before:absolute before:-inset-2.5 before:content-[''] hover:bg-surface-hover hover:text-content"
                                            >
                                                <X size={13} aria-hidden />
                                            </button>
                                        )}
                                    </span>
                                );
                            })}
                        </div>
                        {/* Greyed out, not hidden, once every console is
                                logged: it says why there is nothing to add. */}
                        <Dropdown
                            options={systemOptions(free)}
                            value=""
                            onChange={addOn}
                            disabled={free.length === 0}
                            openOnMount={logId === null && free.length > 0}
                            aria-label="Add a platform"
                            menuClassName="w-60"
                            className="mb-1 ml-1 shrink-0"
                            triggerClassName={cn(
                                "flex size-11 items-center justify-center rounded-sm border border-dashed border-strong text-content-secondary lift hover:border-brand hover:text-content sm:size-9",
                                free.length === 0 &&
                                    "border-subtle text-content-muted opacity-50 hover:border-subtle"
                            )}
                            renderTrigger={() => (
                                <span
                                    title={
                                        free.length === 0
                                            ? "Logged on every platform it’s on"
                                            : "Add a platform"
                                    }
                                >
                                    <Plus size={16} aria-hidden />
                                </span>
                            )}
                        />
                    </div>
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
                            onClick={() => void handleSave()}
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
                !bundle && (
                    <div aria-busy>
                        <TextSkeleton lines={6} />
                    </div>
                )
            )}
            <div className={cn("flex flex-col gap-5", !bundle && "hidden")}>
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

                {fields.has("hype") && (
                    <div className="rounded-md border border-subtle bg-surface-sunken/50 px-5 py-4">
                        <HypeMeter
                            value={draft.hype}
                            gameTitle={game?.title}
                            onChange={(value) =>
                                dispatch({ type: "hype", value })
                            }
                        />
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

                {/* The rest is detail most logs never fill in, so it waits
                    behind one press, open from the start where it's filled. */}
                <div className="border-t border-subtle pt-4">
                    <button
                        type="button"
                        aria-expanded={detailsOpen}
                        aria-controls="log-details"
                        onClick={() => setDetailsOpen((open) => !open)}
                        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left text-label text-content-secondary hover:text-content sm:min-h-9"
                    >
                        <span>
                            {detailsOpen ? "Fewer details" : "More details"}
                            {!detailsOpen && filled > 0 && (
                                <span className="ml-2 text-content-muted">
                                    {filled} filled in
                                </span>
                            )}
                        </span>
                        <ChevronDown
                            size={16}
                            aria-hidden
                            className={cn(
                                "shrink-0 transition-transform",
                                detailsOpen && "rotate-180"
                            )}
                        />
                    </button>
                    {detailsOpen && (
                        <div
                            id="log-details"
                            className="mt-3 flex flex-col gap-5"
                        >
                            <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-4 sm:gap-3.5">
                                {fields.has("hoursPlayed") && (
                                    <Field
                                        label="Hours played"
                                        error={
                                            unreadableHours(draft.hoursPlayed)
                                                ? HOURS_HINT
                                                : undefined
                                        }
                                    >
                                        {(a11y) => (
                                            <Input
                                                inputMode="decimal"
                                                autoComplete="off"
                                                placeholder="0"
                                                className="font-mono tabular-nums"
                                                value={draft.hoursPlayed}
                                                onChange={(e) =>
                                                    dispatch({
                                                        type: "set",
                                                        field: "hoursPlayed",
                                                        value: e.target.value,
                                                    })
                                                }
                                                {...a11y}
                                            />
                                        )}
                                    </Field>
                                )}
                                <Field
                                    label="Hours to beat"
                                    error={
                                        unreadableHours(draft.hoursToBeat)
                                            ? HOURS_HINT
                                            : undefined
                                    }
                                >
                                    {(a11y) => (
                                        <Input
                                            inputMode="decimal"
                                            autoComplete="off"
                                            placeholder="0"
                                            className="font-mono tabular-nums"
                                            value={draft.hoursToBeat}
                                            onChange={(e) =>
                                                dispatch({
                                                    type: "set",
                                                    field: "hoursToBeat",
                                                    value: e.target.value,
                                                })
                                            }
                                            {...a11y}
                                        />
                                    )}
                                </Field>
                                {fields.has("startDate") && (
                                    <Field
                                        label="Started"
                                        action={
                                            <TodayButton
                                                field="started"
                                                onPick={(today) =>
                                                    dispatch({
                                                        type: "set",
                                                        field: "startDate",
                                                        value: today,
                                                    })
                                                }
                                            />
                                        }
                                    >
                                        {(a11y) => (
                                            <Input
                                                type="date"
                                                value={draft.startDate}
                                                onChange={(e) =>
                                                    dispatch({
                                                        type: "set",
                                                        field: "startDate",
                                                        value: e.target.value,
                                                    })
                                                }
                                                {...a11y}
                                            />
                                        )}
                                    </Field>
                                )}
                                {fields.has("finishDate") && (
                                    <Field
                                        label="Finished"
                                        action={
                                            <TodayButton
                                                field="finished"
                                                onPick={(today) =>
                                                    dispatch({
                                                        type: "set",
                                                        field: "finishDate",
                                                        value: today,
                                                    })
                                                }
                                            />
                                        }
                                    >
                                        {(a11y) => (
                                            <Input
                                                type="date"
                                                value={draft.finishDate}
                                                onChange={(e) =>
                                                    dispatch({
                                                        type: "set",
                                                        field: "finishDate",
                                                        value: e.target.value,
                                                    })
                                                }
                                                {...a11y}
                                            />
                                        )}
                                    </Field>
                                )}
                            </div>

                            <div className="grid gap-5 lg:grid-cols-2">
                                {!(tab?.logId === null && savedCount > 0) && (
                                    <div>
                                        <span
                                            id="log-platform-label"
                                            className="mb-2 block text-label text-content-muted"
                                        >
                                            Platform
                                        </span>
                                        <Dropdown
                                            options={systemOptions(
                                                available.filter(
                                                    (s) =>
                                                        !taken.includes(s.slug)
                                                ),
                                                tab &&
                                                    needsConsole(
                                                        {
                                                            ...tab,
                                                            draft: {
                                                                ...draft,
                                                                system: "",
                                                            },
                                                        },
                                                        tabs
                                                    )
                                                    ? undefined
                                                    : "Not set"
                                            )}
                                            value={draft.system}
                                            placeholder="Not set"
                                            aria-labelledby="log-platform-label"
                                            onChange={chooseSystem}
                                        />
                                        {consoleError && (
                                            <p
                                                role="alert"
                                                className="mt-2 text-body-sm text-danger"
                                            >
                                                {consoleError}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {fields.has("achievements") && (
                                    <div>
                                        <div className="mb-2 flex items-baseline justify-between gap-3">
                                            <span className="text-label text-content-muted">
                                                Achievements
                                            </span>
                                            {progress !== null && (
                                                <span
                                                    className={cn(
                                                        "text-label-sm",
                                                        completionTone(progress)
                                                            .text
                                                    )}
                                                >
                                                    {formatPercent(progress)} ·{" "}
                                                    {
                                                        draft.achievementsCompleted
                                                    }{" "}
                                                    of {draft.achievementsTotal}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2.5">
                                            <NumberInput
                                                min={0}
                                                aria-label="Achievements completed"
                                                placeholder="0"
                                                value={
                                                    draft.achievementsCompleted
                                                }
                                                onChange={(e) =>
                                                    dispatch({
                                                        type: "set",
                                                        field: "achievementsCompleted",
                                                        value: e.target.value,
                                                    })
                                                }
                                                className="w-22"
                                            />
                                            <span className="font-mono text-[13px] text-content-muted">
                                                of
                                            </span>
                                            <NumberInput
                                                min={0}
                                                aria-label="Achievements total"
                                                placeholder="0"
                                                value={draft.achievementsTotal}
                                                onChange={(e) =>
                                                    dispatch({
                                                        type: "set",
                                                        field: "achievementsTotal",
                                                        value: e.target.value,
                                                    })
                                                }
                                                className="w-22"
                                            />
                                            <Progress
                                                size="lg"
                                                value={progress ?? 0}
                                                label="Achievements earned"
                                                className="flex-1"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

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
                        const rest = tabs.filter((t) => t.key !== active);
                        if (rest.length === 0) return onClose();
                        setTabs(rest);
                        setActive(rest[0]!.key);
                    }}
                />
            )}
        </Popup>
    );
};

export default CreateOrEditGameLogPopup;
