import {
    GAME_STATUSES,
    PLAYED_STATUSES,
    STATUS_PRESENTATION,
    type DisplayStatus,
    type GameStatus,
    type PlayedStatus,
} from "../../constants/gameStatus";
import { cn } from "../../lib/cn";
import Reveal from "../ui/Reveal";

/* Chosen, a plate is its status's own colour through and through, deep
   enough for white in both themes: by night the statuses' own hues are too
   pale for it. Complete class strings, because Tailwind emits what it finds
   literally. */
const CHOSEN: Record<DisplayStatus, string> = {
    played: "bg-action",
    playing: "bg-[#c2410c]",
    backlog: "bg-[#0e7490]",
    wishlist: "bg-[#db2777]",
    finished: "bg-[#047857]",
    mastered: "bg-[linear-gradient(120deg,#a16207,#7c4a03)]",
    shelved: "bg-[#475569]",
    retired: "bg-[#b91c1c]",
};

const RESTING = "bg-surface-sunken text-content hover:bg-surface-active";

const ROW = "grid grid-cols-4 gap-2 sm:gap-2.5";
const FOCUS =
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** The mark keeps its status's hue until the whole plate takes it. */
const Mark = ({
    status,
    selected,
    size = 20,
}: {
    status: DisplayStatus;
    selected: boolean;
    size?: number;
}) => {
    const { mark: Icon, markTone } = STATUS_PRESENTATION[status];
    return (
        <Icon
            width={size}
            height={size}
            aria-hidden
            className={cn("shrink-0", !selected && markTone)}
        />
    );
};

/** Where the game stands, in one row at any width. Played has a second under
 *  it, how it ended: in a menu, testers never learned those were there. */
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
    <div>
        <fieldset>
            <legend className="sr-only">Status</legend>
            <div className={ROW}>
                {GAME_STATUSES.map((status) => {
                    const selected = status === value;
                    return (
                        <button
                            key={status}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                                if (!selected) onChange(status);
                            }}
                            className={cn(
                                "flex h-17 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md text-label lift sm:h-13 sm:flex-row sm:gap-2.5 sm:text-body",
                                FOCUS,
                                // Always Played's own: how it ended has
                                // its colour just below.
                                selected
                                    ? cn(CHOSEN[status], "text-white")
                                    : RESTING
                            )}
                        >
                            <Mark status={status} selected={selected} />
                            <span className="max-w-full truncate">
                                {STATUS_PRESENTATION[status].label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </fieldset>
        <Reveal open={value === "played"}>
            <fieldset className="pt-2 sm:pt-2.5">
                <legend className="sr-only">How it ended</legend>
                {/* One tray rather than four more plates: a single answer
                    about the plate above it. */}
                <div className="grid grid-cols-4 gap-1 rounded-md bg-surface-sunken p-1">
                    {PLAYED_STATUSES.map((status) => {
                        const { label, hint } = STATUS_PRESENTATION[status];
                        const selected = status === playedStatus;
                        return (
                            <button
                                key={status}
                                type="button"
                                aria-pressed={selected}
                                title={hint}
                                // Pressed again, it's just played.
                                onClick={() =>
                                    onPlayedStatusChange(
                                        selected ? null : status
                                    )
                                }
                                className={cn(
                                    "flex h-15 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-sm text-label-sm font-medium lift sm:h-11 sm:flex-row sm:gap-2 sm:text-body-sm",
                                    FOCUS,
                                    selected
                                        ? cn(CHOSEN[status], "text-white")
                                        : "text-content-secondary hover:bg-surface-active hover:text-content"
                                )}
                            >
                                <Mark
                                    status={status}
                                    selected={selected}
                                    size={18}
                                />
                                <span className="truncate">{label}</span>
                            </button>
                        );
                    })}
                </div>
            </fieldset>
        </Reveal>
    </div>
);
