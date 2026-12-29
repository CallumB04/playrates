import { ChevronDown } from "lucide-react";
import {
    displayStatusFor,
    GAME_STATUSES,
    STATUS_PRESENTATION,
    type DisplayStatus,
    type GameStatus,
    type PlayedStatus,
} from "../../constants/gameStatus";
import { cn } from "../../lib/cn";
import Dropdown from "../ui/Dropdown";
import { PLAYED_OPTIONS } from "./playedOptions";

const plateClass = (status: DisplayStatus, selected: boolean) =>
    cn(
        "relative flex h-17 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md text-label lift sm:h-13 sm:flex-row sm:gap-2.5 sm:text-body",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        selected
            ? STATUS_PRESENTATION[status].fill
            : "bg-surface-sunken text-content hover:bg-surface-active"
    );

/** The mark keeps its status's hue until the whole plate takes it. */
const Mark = ({
    status,
    selected,
}: {
    status: DisplayStatus;
    selected: boolean;
}) => {
    const { mark: Icon, markTone } = STATUS_PRESENTATION[status];
    return (
        <Icon
            width={20}
            height={20}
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
    /** Null until one is chosen. */
    value: GameStatus | null;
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

                /* Played is a menu whether or not it's chosen, its arrow
                   always showing: as a plain plate until chosen, testers
                   never learned the endings existed. One press chooses
                   Played and opens the menu on it, so leaving it there is
                   plainly an answer, and the endings as plates of their own
                   made it look like one was missing. Chosen, it wears the
                   ending, as the badge for that log will. */
                if (status === "played") {
                    const shown = selected
                        ? displayStatusFor("played", playedStatus)
                        : "played";
                    return (
                        <Dropdown
                            key={status}
                            options={PLAYED_OPTIONS}
                            value={selected ? (playedStatus ?? "") : ""}
                            aria-label={
                                shown === "played"
                                    ? label
                                    : `${label}, ${STATUS_PRESENTATION[shown].label}`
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
                            triggerClassName={plateClass(shown, selected)}
                            renderTrigger={(_, open) => (
                                <>
                                    <Mark status={shown} selected={selected} />
                                    <span className="flex max-w-full min-w-0 items-center gap-1.5">
                                        <span className="truncate">
                                            {STATUS_PRESENTATION[shown].label}
                                        </span>
                                        <ChevronDown
                                            aria-hidden
                                            strokeWidth={2.4}
                                            className={cn(
                                                // In the corner on a phone, or Mastered fills the plate.
                                                "absolute top-2 right-2 size-3.5 shrink-0 transition-transform duration-200 sm:static sm:size-4",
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
                        onClick={() => {
                            if (!selected) onChange(status);
                        }}
                        className={plateClass(status, selected)}
                    >
                        <Mark status={status} selected={selected} />
                        <span className="max-w-full truncate">{label}</span>
                    </button>
                );
            })}
        </div>
    </fieldset>
);
