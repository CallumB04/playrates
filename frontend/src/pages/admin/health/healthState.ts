import type { AdminHealth } from "@playrates/shared";

export type SystemState = "up" | "slow" | "down";

/** Past this, a ping that should take tens of milliseconds is worth a look. */
const SLOW_DATABASE_MS = 800;

/** Each system's state, judged the same way everywhere it is shown. */
export const systemStates = (h: AdminHealth) => {
    const igdbFailingNow =
        h.igdb.lastFailureAt !== null &&
        (h.igdb.lastRequestAt === null ||
            h.igdb.lastFailureAt >= h.igdb.lastRequestAt);

    const database: SystemState = !h.database.ok
        ? "down"
        : (h.database.latencyMs ?? 0) > SLOW_DATABASE_MS
          ? "slow"
          : "up";
    const igdb: SystemState = !h.igdb.configured
        ? "down"
        : igdbFailingNow
          ? "slow"
          : "up";
    const errors: SystemState =
        h.errors.last24h === 0 ? "up" : h.errors.last24h < 10 ? "slow" : "down";

    return { api: "up" as SystemState, database, igdb, errors };
};

/** The one sentence the page leads with: all well, or the worst of it. Its
 *  short form is for the overview, where it has a line to itself. */
export const headline = (
    states: ReturnType<typeof systemStates>,
    failed = 0
): { text: string; short?: string; state: SystemState } => {
    if (states.database === "down")
        return { text: "The database isn’t answering.", state: "down" };
    if (states.errors === "down")
        return { text: "The API is failing requests.", state: "down" };
    if (states.igdb === "down")
        return {
            text: "IGDB isn’t set up, so no new games can arrive.",
            short: "IGDB isn’t set up",
            state: "down",
        };
    if (states.igdb === "slow")
        return {
            text: "IGDB is failing, so search is using the catalogue alone.",
            short: "IGDB is failing",
            state: "slow",
        };
    if (states.database === "slow")
        return { text: "The database is slow to answer.", state: "slow" };
    if (states.errors === "slow") {
        return {
            text: `Answering, but ${failed === 1 ? "1 request" : `${failed} requests`} failed in the last day.`,
            state: "slow",
        };
    }
    return { text: "Everything is answering.", state: "up" };
};

/** Each state in words and in its status colour, for its dot and its word. */
export const STATE: Record<
    SystemState,
    { word: string; dot: string; text: string }
> = {
    up: { word: "Answering", dot: "bg-success", text: "text-success" },
    slow: { word: "Struggling", dot: "bg-warning", text: "text-warning" },
    down: { word: "Down", dot: "bg-danger", text: "text-danger" },
};
