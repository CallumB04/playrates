import {
    displayStatusFor,
    GAME_STATUSES,
    PLAYED_STATUSES,
    STATUS_PRESENTATION,
    type DisplayStatus,
    type GameStatus,
    type PlayedStatus,
} from "../../constants/gameStatus";
import { cn } from "../../lib/cn";
import Reveal from "../ui/Reveal";

/* Chosen, a plate is its status's own colour through and through, with the
   ink that reads on it in each theme: orange and gold are too pale for white
   by day, and by night all but the brand's purple are. Complete class
   strings, because Tailwind emits what it finds literally. */
const CHOSEN: Record<DisplayStatus, string> = {
    played: "bg-action text-white",
    playing: "bg-status-playing text-(--ink-950)",
    backlog: "bg-status-backlog text-white dark:text-(--ink-950)",
    wishlist: "bg-status-wishlist text-white dark:text-(--ink-950)",
    finished: "bg-status-finished text-white dark:text-(--ink-950)",
    mastered:
        "bg-(--status-mastered-sheen) text-(--ink-950) dark:bg-status-mastered",
    shelved: "bg-status-shelved text-white dark:text-(--ink-950)",
    retired: "bg-status-retired text-white dark:text-(--ink-950)",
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
                                // Played takes the colour of how it ended.
                                selected
                                    ? CHOSEN[
                                          displayStatusFor(status, playedStatus)
                                      ]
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
                <div className={ROW}>
                    {PLAYED_STATUSES.map((status) => {
                        const { label, hint, chip } =
                            STATUS_PRESENTATION[status];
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
                                    "flex h-13 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-sm border text-label-sm lift sm:h-10 sm:flex-row sm:gap-2 sm:text-body-sm",
                                    FOCUS,
                                    selected
                                        ? cn(chip, "font-semibold")
                                        : "border-subtle text-content-secondary hover:border-strong hover:text-content"
                                )}
                            >
                                <Mark
                                    status={status}
                                    selected={false}
                                    size={14}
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
