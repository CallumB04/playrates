import { useEffect, useMemo, useState } from "react";
import { headlineOf, type Game, type LogBundle } from "@playrates/shared";
import { usePlatformSystems } from "../../hooks/queries/useGames";
import { readLastSystem } from "../../lib/drafts";
import { familyOf, systemsForGame } from "../../lib/gameSystems";
import { logReducer, type LogAction } from "./logEditorReducer";
import {
    addPlatform,
    NEW_TAB,
    newTab,
    startingTab,
    tabForLog,
    takenBy,
    type LogTab,
} from "./logTabs";

interface LogTabsOptions {
    /** Undefined until what's logged is known. */
    bundle: LogBundle | undefined;
    /** The log to open on, as the editor was asked for it. */
    logId: number | null | undefined;
    game: Pick<Game, "systems"> | undefined;
}

/** The log editor's tabs, one per console, each with its own draft, and the
 *  consoles left to give them. */
export const useLogTabs = ({ bundle, logId, game }: LogTabsOptions) => {
    const { data: systems } = usePlatformSystems();
    const [tabs, setTabs] = useState<LogTab[]>([]);
    const [active, setActive] = useState<string>(NEW_TAB);
    const [hydrated, setHydrated] = useState(false);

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
    const taken = takenBy(tabs, active);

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

    const setSystem = (value: string) => {
        dispatch({
            type: "system",
            value,
            platform: familyOf(available, value) ?? "",
        });
    };

    /* "+" asks which console, then opens a log on it, or names the log
       that has none. One new log at a time: choosing again while it's open
       moves that one instead. */
    const addTab = (slug: string) => {
        const next = addPlatform(tabs, {
            system: slug,
            platform: familyOf(systems ?? [], slug) ?? "",
        });
        setTabs(next.tabs);
        setActive(next.active);
    };
    /** Moves to the first tab left; false when that was the last one. */
    const removeTab = (key: string): boolean => {
        const rest = tabs.filter((t) => t.key !== key);
        if (rest.length === 0) return false;
        setTabs(rest);
        setActive(rest[0]!.key);
        return true;
    };

    return {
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
    };
};
