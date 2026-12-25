import { Plus, X } from "lucide-react";
import type { PlatformSystem } from "@playrates/shared";
import { cn } from "../../lib/cn";
import { systemOptions } from "../../lib/platformIcons";
import Dropdown from "../ui/Dropdown";
import { isDirty, NEW_TAB, type LogTab } from "./logTabs";
import { usePlayedOn } from "./usePlayedOn";

interface LogTabStripProps {
    tabs: LogTab[];
    active: string;
    onPick: (key: string) => void;
    onDiscardNew: () => void;
    /** Consoles the game is on that no tab has yet. */
    free: PlatformSystem[];
    /** Opens with the "+" already asking which console. */
    openAdd: boolean;
    onAdd: (system: string) => void;
}

/** A tab per console, like the shelves on a game page: scrolls inside itself
 *  on a phone rather than pushing the page sideways. */
const LogTabStrip = ({
    tabs,
    active,
    onPick,
    onDiscardNew,
    free,
    openAdd,
    onAdd,
}: LogTabStripProps) => {
    const playedOn = usePlayedOn();
    return (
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
                        (t.logId === null ? "New platform" : "No platform");
                    return (
                        <span
                            key={t.key}
                            className={cn(
                                "flex shrink-0 items-center border-b-2",
                                selected ? "border-brand" : "border-transparent"
                            )}
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                onClick={() => onPick(t.key)}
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
                                    onClick={onDiscardNew}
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
                onChange={onAdd}
                disabled={free.length === 0}
                openOnMount={openAdd && free.length > 0}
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
    );
};

export default LogTabStrip;
