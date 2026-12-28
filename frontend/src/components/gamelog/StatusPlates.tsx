import {
    displayStatusFor,
    GAME_STATUSES,
    STATUS_PRESENTATION,
    type DisplayStatus,
    type GameStatus,
    type PlayedStatus,
} from "../../constants/gameStatus";
import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/cn";
import Dropdown from "../ui/Dropdown";
import { PLAYED_OPTIONS } from "./playedOptions";

/* Chosen, a plate is its status's own colour through and through, with the
   ink that reads on it in each theme: orange and gold are too pale for white
   by day, and by night all but the brand's purple are. Complete class
   strings, because Tailwind emits what it finds literally. */
const CHOSEN: Record<DisplayStatus, string> = {
    played: "bg-action text-white shadow-[0_10px_24px_-10px_var(--status-played)]",
    playing:
        "bg-status-playing text-(--ink-950) shadow-[0_10px_24px_-10px_var(--status-playing)]",
    backlog:
        "bg-status-backlog text-white shadow-[0_10px_24px_-10px_var(--status-backlog)] dark:text-(--ink-950)",
    wishlist:
        "bg-status-wishlist text-white shadow-[0_10px_24px_-10px_var(--status-wishlist)] dark:text-(--ink-950)",
    finished:
        "bg-status-finished text-white shadow-[0_10px_24px_-10px_var(--status-finished)] dark:text-(--ink-950)",
    mastered:
        "bg-(--status-mastered-sheen) text-(--ink-950) dark:bg-status-mastered shadow-[0_10px_24px_-10px_var(--status-mastered)]",
    shelved:
        "bg-status-shelved text-white shadow-[0_10px_24px_-10px_var(--status-shelved)] dark:text-(--ink-950)",
    retired:
        "bg-status-retired text-white shadow-[0_10px_24px_-10px_var(--status-retired)] dark:text-(--ink-950)",
};

const RESTING = "bg-surface-sunken text-content hover:bg-surface-active";

const BASE =
    "lift flex h-17 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md text-label " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:h-14 sm:flex-row sm:gap-2.5 sm:text-body";

/** The mark keeps its status's hue until the whole plate takes it. */
const Mark = ({
    status,
    selected,
}: {
    status: DisplayStatus;
    selected: boolean;
}) => {
    const { icon: Icon, markTone } = STATUS_PRESENTATION[status];
    return (
        <Icon
            size={20}
            strokeWidth={2.2}
            aria-hidden
            className={cn("shrink-0", !selected && markTone)}
        />
    );
};

/** Where the game stands, in one row at any width. */
export const StatusPlates = ({
    value,
    onChange,
    playedStatus,
    onPlayedStatusChange,
}: {
    value: GameStatus;
    onChange: (status: GameStatus) => void;
    playedStatus: PlayedStatus | null;
    onPlayedStatusChange: (status: PlayedStatus | null) => void;
}) => (
    <fieldset>
        <legend className="sr-only">Status</legend>
        <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
            {GAME_STATUSES.map((status) => {
                const { label } = STATUS_PRESENTATION[status];
                const selected = status === value;

                /* Played is a menu whether or not it is chosen, its chevron
                   always showing: as a plain plate until chosen, testers never
                   learned the endings existed. One press chooses Played and
                   opens the menu on it, ticked, so leaving it there is
                   plainly an answer. Chosen, it wears the ending, the way a
                   badge for that log would. */
                if (status === "played") {
                    const shown = selected
                        ? displayStatusFor("played", playedStatus)
                        : "played";
                    const ending = selected && playedStatus;

                    return (
                        <Dropdown
                            key={status}
                            options={PLAYED_OPTIONS}
                            value={selected ? (playedStatus ?? "") : ""}
                            aria-label={
                                ending
                                    ? `Played, ${STATUS_PRESENTATION[ending].label}`
                                    : "Played"
                            }
                            onOpen={() => {
                                if (!selected) onChange("played");
                            }}
                            onChange={(next) =>
                                onPlayedStatusChange(
                                    (next || null) as PlayedStatus | null
                                )
                            }
                            menuClassName="w-60"
                            triggerClassName={cn(
                                BASE,
                                selected ? CHOSEN[shown] : RESTING
                            )}
                            renderTrigger={(chosen, open) => (
                                <>
                                    <Mark status={shown} selected={selected} />
                                    <span className="flex min-w-0 items-center gap-0.5 sm:gap-1.5">
                                        <span className="truncate">
                                            {selected
                                                ? (chosen?.label ?? label)
                                                : label}
                                        </span>
                                        <ChevronDown
                                            aria-hidden
                                            strokeWidth={2.4}
                                            className={cn(
                                                "size-3 shrink-0 transition-transform duration-200 sm:size-4",
                                                !selected &&
                                                    "text-content-muted",
                                                open && "rotate-180"
                                            )}
                                        />
                                    </span>
                                </>
                            )}
                        />
                    );
                }

                return (
                    <button
                        key={status}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChange(status)}
                        className={cn(
                            BASE,
                            selected ? CHOSEN[status] : RESTING
                        )}
                    >
                        <Mark status={status} selected={selected} />
                        <span className="max-w-full truncate">{label}</span>
                    </button>
                );
            })}
        </div>
    </fieldset>
);
