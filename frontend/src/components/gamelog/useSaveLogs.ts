import type { Game, GameLog } from "@playrates/shared";
import { ApiError, askFollowUp } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { useNotify } from "../../contexts/NotificationContext";
import { OFFER_DWELL_MS } from "../../contexts/notificationQueue";
import {
    useLogMutations,
    useMyGameLogIds,
} from "../../hooks/queries/useGameLogs";
import { writeLastSystem } from "../../lib/drafts";
import { holdFollowUp } from "../../lib/followUp";
import { shareMoment } from "../../lib/shareMoment";
import { toGameLogInput, toReviewInput } from "./logEditorReducer";
import {
    firstProblem,
    isDirty,
    justDone,
    justLoved,
    savedTab,
    type LogProblem,
    type LogTab,
} from "./logTabs";
import { milestoneIn, momentIn, savedMessage } from "./saveOutcome";

/** How long the save's own toast waits to hear whether there's an offer. */
const ASK_MS = 1500;

/** The offer to follow a save, if there's one to make. No answer in time is
 *  a no: it's never worth holding up "Entry saved" for. */
const followUpTo = async (gameId: number, pending: LogTab[]) => {
    const loved = justLoved(pending);
    const done = justDone(pending);
    if (!loved && !done) return null;
    return Promise.race([
        askFollowUp({ gameId, loved, done }).catch(() => null),
        new Promise<null>((resolve) => setTimeout(resolve, ASK_MS, null)),
    ]);
};

interface SaveLogsOptions {
    gameId: number;
    game: Pick<Game, "id" | "title"> | undefined;
    tabs: LogTab[];
    setTabs: (tabs: LogTab[]) => void;
    setActive: (key: string) => void;
    /** Logs the game had when the editor opened. */
    savedCount: number;
    nameOf: (tab: LogTab) => string | null;
    /** Why a tab can't be saved, once it's the one showing. */
    onProblem: (problem: LogProblem) => void;
    onClose: () => void;
}

/** Writes every tab with changes, then closes. The review is a separate
 *  resource with no transaction between the two, so a log saves first and a
 *  failed review is reported on its own. */
export const useSaveLogs = ({
    gameId,
    game,
    tabs,
    setTabs,
    setActive,
    savedCount,
    nameOf,
    onProblem,
    onClose,
}: SaveLogsOptions) => {
    const notify = useNotify();
    const { user } = useAuth();
    const mutations = useLogMutations();
    // How many games are logged before this one, to tell the first.
    const { data: loggedIds } = useMyGameLogIds();
    const busy =
        mutations.create.isPending ||
        mutations.update.isPending ||
        mutations.saveReview.isPending ||
        mutations.removeReview.isPending;

    const save = async () => {
        const pending = tabs.filter(isDirty);
        if (pending.length === 0) return onClose();

        // Every tab checks out before anything is written.
        const problem = firstProblem(pending, tabs);
        if (problem) {
            setActive(problem.key);
            onProblem(problem);
            return;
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
                    onProblem({
                        about: "console",
                        message: `You’ve already logged this on ${nameOf(t) ?? "that platform"}.`,
                    });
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

        const count = (loggedIds?.length ?? 0) + 1;
        const saved = { pending, savedCount, created, count };
        // The first game is its own moment, and one thing is asked at a time.
        const followUp =
            game && !milestoneIn(saved)
                ? await followUpTo(gameId, pending)
                : null;
        if (game && followUp?.offer) {
            holdFollowUp({
                kind: followUp.offer,
                game,
                friend: followUp.friend,
            });
        }
        const moment =
            user &&
            game &&
            !followUp?.offer &&
            momentIn(saved, user.username, game);
        notify(
            savedMessage(saved, nameOf),
            "success",
            undefined,
            moment
                ? {
                      label: "Share",
                      dwell: OFFER_DWELL_MS,
                      onClick: () => shareMoment(moment),
                  }
                : undefined
        );
        onClose();
    };

    return { save, busy };
};
