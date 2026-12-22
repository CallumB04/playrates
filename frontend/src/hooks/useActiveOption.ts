import { useState } from "react";

/**
 * The highlighted option in a search-and-pick list, back on the first
 * whenever the results change: a highlight left on row three of the last
 * search would have Enter pick whatever landed there.
 *
 * `results` is anything that changes when they do, such as their ids joined.
 */
export const useActiveOption = (results: string, count: number) => {
    const [state, setState] = useState({ results, active: 0 });
    // Reset while rendering, not in an effect, so no frame ever shows the
    // old highlight on the new results.
    const current = state.results === results ? state : { results, active: 0 };
    if (current !== state) setState(current);
    const active = Math.min(current.active, Math.max(0, count - 1));
    const setActive = (next: number | ((i: number) => number)) =>
        setState((s) => ({
            results: s.results,
            active: typeof next === "function" ? next(s.active) : next,
        }));
    return [active, setActive] as const;
};
