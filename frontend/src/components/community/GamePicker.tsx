import {
    useId,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { queryKeys, searchGames } from "../../api";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useDismiss } from "../../hooks/useDismiss";
import { useActiveOption } from "../../hooks/useActiveOption";
import { exactFirst } from "../../lib/exactFirst";
import { releaseYear } from "../../lib/format";
import { cn } from "../../lib/cn";
import GameCover from "../game/GameCover";
import LoadingSpinner from "../LoadingSpinner";
import { SearchInput } from "../ui/Input";
import Button from "../ui/Button";

export interface PickedGame {
    id: number;
    title: string;
    coverUrl: string | null;
    releaseDate?: string | null;
}

interface GamePickerProps {
    value: PickedGame | null;
    onChange: (game: PickedGame | null) => void;
    id?: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
    /** What the empty box says it's for. */
    placeholder?: string;
    /** Something to say on a game's row: where you've logged it, say. The
     *  games it says something about rise to the top. */
    markFor?: (gameId: number) => ReactNode;
    autoFocus?: boolean;
    /** Results in the flow rather than over what's below, for a popup that
     *  would otherwise have to keep empty room for them. */
    inlineResults?: boolean;
    /** Games to leave out of the results: ones already chosen, say. */
    exclude?: readonly number[];
    disabled?: boolean;
}

const RESULTS = 6;
/* With marks to rise, a wider search to rise from: a game you've logged
   can sit a way down a search for a common word. */
const MARKED_SEARCH = 24;
const MARKED_RESULTS = 8;

/**
 * Choose the game a thread is about. Once chosen it shows as the game, not a
 * field, with a way to change it — the common arrival is from a game's own
 * page with the choice already made.
 */
const GamePicker = ({
    value,
    onChange,
    placeholder = "Search for a game",
    markFor,
    autoFocus,
    inlineResults = false,
    exclude,
    disabled = false,
    ...a11y
}: GamePickerProps) => {
    const listId = useId();
    const [term, setTerm] = useState("");
    const [open, setOpen] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const debounced = useDebouncedValue(term.trim(), 250);
    const hasTerm = debounced.length >= 2;

    const fetched = markFor ? MARKED_SEARCH : RESULTS;
    const { data, isFetching } = useQuery({
        queryKey: queryKeys.games.pick(debounced, fetched),
        queryFn: () => searchGames(debounced, fetched),
        enabled: hasTerm && !value,
        staleTime: 30_000,
    });
    const found = (hasTerm ? (data?.data ?? []) : []).filter(
        (game) => !exclude?.includes(game.id)
    );
    const results = exactFirst(
        markFor
            ? [
                  ...found.filter((game) => markFor(game.id)),
                  ...found.filter((game) => !markFor(game.id)),
              ]
            : found,
        debounced
    ).slice(0, markFor ? MARKED_RESULTS : RESULTS);
    const [active, setActive] = useActiveOption(
        results.map((game) => game.id).join(),
        results.length
    );
    // The list on screen is for an older term until the search catches up.
    const settled = debounced === term.trim() && !isFetching;

    useDismiss([wrapRef], () => setOpen(false), { enabled: open });

    const choose = (game: PickedGame) => {
        onChange(game);
        setTerm("");
        setOpen(false);
    };

    if (value) {
        return (
            <div className="flex items-center gap-3 rounded-sm border border-subtle bg-surface-field p-2 pr-2.5">
                <GameCover
                    sizes="40px"
                    coverUrl={value.coverUrl}
                    title={value.title}
                    className="aspect-3/4 w-10 shrink-0 overflow-hidden rounded-xs"
                />
                <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-content">
                        {value.title}
                    </span>
                    {value.releaseDate && (
                        <span className="font-mono text-label-sm text-content-muted">
                            {releaseYear(value.releaseDate)}
                        </span>
                    )}
                </span>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="min-h-11 sm:min-h-9"
                    onClick={() => {
                        onChange(null);
                        requestAnimationFrame(() => inputRef.current?.focus());
                    }}
                >
                    <X size={14} aria-hidden />
                    Change game
                </Button>
            </div>
        );
    }

    const showList = open && hasTerm && !disabled;

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
            // Spent on the list, so the popup around it stays open.
            if (showList) event.preventDefault();
            return setOpen(false);
        }
        if (results.length === 0) return;
        if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(results.length - 1, i + 1));
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((i) => Math.max(0, i - 1));
        } else if (event.key === "Enter" && open) {
            event.preventDefault();
            // Not a game from the last search for what's been typed since.
            const game = settled ? results[active] : undefined;
            if (game) choose(game);
        }
    };

    return (
        <div ref={wrapRef} className="relative">
            {/* The field in a box of its own, so the icon centres on it and
                not on the results when they open below in the flow. */}
            <div className="relative">
                <Search
                    size={15}
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-content-muted"
                />
                <SearchInput
                    ref={inputRef}
                    {...a11y}
                    autoFocus={autoFocus}
                    role="combobox"
                    aria-expanded={showList}
                    aria-controls={listId}
                    aria-autocomplete="list"
                    aria-activedescendant={
                        showList && results[active]
                            ? `${listId}-${results[active].id}`
                            : undefined
                    }
                    autoComplete="off"
                    disabled={disabled}
                    placeholder={placeholder}
                    value={term}
                    onChange={(event) => {
                        setTerm(event.target.value);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={onKeyDown}
                />
            </div>

            {showList && (
                <ul
                    id={listId}
                    role="listbox"
                    aria-label="Games"
                    className={cn(
                        "mt-1.5 max-h-80 overflow-y-auto rounded-md border border-subtle bg-surface-overlay p-1",
                        inlineResults
                            ? "max-h-[45dvh]"
                            : "absolute inset-x-0 top-full z-20 shadow-lifted"
                    )}
                >
                    {results.length === 0 ? (
                        <li className="flex items-center gap-2 px-3 py-3 text-body-sm text-content-muted">
                            {isFetching ? (
                                <>
                                    <LoadingSpinner size="xs" label={null} />
                                    Searching…
                                </>
                            ) : (
                                "No games match that."
                            )}
                        </li>
                    ) : (
                        results.map((game, i) => (
                            <li
                                key={game.id}
                                id={`${listId}-${game.id}`}
                                role="option"
                                aria-selected={i === active}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => choose(game)}
                                // Moving, not entering: a list that redraws
                                // under a resting pointer mustn't move the
                                // highlight to whatever lands beneath it.
                                onPointerMove={() =>
                                    i !== active && setActive(i)
                                }
                                className={cn(
                                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-2 py-1.5 text-body-sm text-content",
                                    i === active && "bg-surface-hover"
                                )}
                            >
                                <GameCover
                                    sizes="40px"
                                    coverUrl={game.coverUrl}
                                    title={game.title}
                                    className="aspect-3/4 w-7 shrink-0 overflow-hidden rounded-xs"
                                />
                                <span className="min-w-0 flex-1 truncate">
                                    {game.title}
                                </span>
                                {markFor?.(game.id)}
                                <span className="shrink-0 font-mono text-label-sm text-content-muted">
                                    {releaseYear(game.releaseDate)}
                                </span>
                            </li>
                        ))
                    )}
                </ul>
            )}
        </div>
    );
};

export default GamePicker;
