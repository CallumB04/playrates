import type { Game } from "@playrates/shared";
import { logMilestone } from "../../lib/logMilestone";
import type { ShareMoment } from "../../lib/shareMoment";
import { finishedMoment, shelfMoment } from "../share/shareText";
import { justFinished, type LogTab } from "./logTabs";

export interface SavedLogs {
    /** The tabs that were written, as they stood before. */
    pending: LogTab[];
    /** Logs the game had when the editor opened. */
    savedCount: number;
    created: boolean;
    /** Games logged, this one counted as new. */
    count: number;
}

/* A new game that lands on a milestone says so: the moment people remember a
   site by. Another console of a game already logged isn't a new game, and
   ordinary saves stay plain. */
export const milestoneIn = ({ savedCount, created, count }: SavedLogs) =>
    savedCount === 0 && created ? logMilestone(count) : null;

/** What the toast says once everything has saved. */
export const savedMessage = (
    saved: SavedLogs,
    nameOf: (tab: LogTab) => string | null
): string => {
    const milestone = milestoneIn(saved);
    if (milestone) return milestone;
    const [only, ...others] = saved.pending;
    if (!only || others.length > 0) return "Logs updated";
    if (only.logId !== null) return "Entry updated";
    return saved.savedCount > 0
        ? `Added ${nameOf(only) ?? "another platform"} to your logs`
        : "Entry saved";
};

/** Finishing a game, or a shelf reaching a round number, is the moment
 *  someone might tell their friends; anything else isn't. */
export const momentIn = (
    saved: SavedLogs,
    username: string,
    game: Pick<Game, "id" | "title">
): ShareMoment | null => {
    if (milestoneIn(saved)) return shelfMoment(username, saved.count);
    const finished = justFinished(saved.pending);
    return finished
        ? finishedMoment(
              username,
              game,
              finished.draft.rating,
              finished.draft.playedStatus === "mastered"
          )
        : null;
};
