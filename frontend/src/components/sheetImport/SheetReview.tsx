import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { importSheet } from "../../api";
import { useNotify } from "../../contexts/NotificationContext";
import { cn } from "../../lib/cn";
import { formatCount, releaseYear } from "../../lib/format";
import { saveErrorMessage } from "../../lib/saveErrors";
import {
    importFrom,
    reviewOrder,
    type Draft,
} from "../../lib/sheetImport/rows";
import GamePicker from "../community/GamePicker";
import GameCover from "../game/GameCover";
import Button from "../ui/Button";
import Toggle from "../ui/Toggle";
import { games, importedMessage } from "./sheetCopy";

const SHOWN_AT_ONCE = 100;

/**
 * Each row with the game it was matched to: the sure ones ticked, the
 * rest waiting to be looked at and put first. Any can be swapped for
 * another game, and one we couldn't find searched for.
 */
const SheetReview = ({
    drafts: initial,
    onBack,
    onDone,
    onImported,
}: {
    drafts: Draft[];
    onBack: () => void;
    onDone: () => void;
    onImported?: (games: number) => void;
}) => {
    const notify = useNotify();
    const queryClient = useQueryClient();
    const [drafts, setDrafts] = useState(() => reviewOrder(initial));
    const [shown, setShown] = useState(SHOWN_AT_ONCE);
    const [changing, setChanging] = useState<number | null>(null);

    const found = drafts.filter((d) => d.match.game).length;
    const chosen = importFrom(drafts).length;

    const update = (index: number, patch: Partial<Draft>) =>
        setDrafts((current) =>
            current.map((d) => (d.row.index === index ? { ...d, ...patch } : d))
        );

    const add = useMutation({
        mutationFn: () => importSheet({ games: importFrom(drafts) }),
        onSuccess: (result) => {
            // Shelves, stats, progress and the home page all moved.
            void queryClient.invalidateQueries();
            if (onImported) {
                onImported(result.added + (result.updated ?? 0));
                return;
            }
            notify(importedMessage(result), "success");
            onDone();
        },
        onError: (error) =>
            notify(
                saveErrorMessage(error, "Those didn’t go in. Try again."),
                "error"
            ),
    });

    return (
        <div className="flex flex-col gap-4 pt-2">
            <div>
                <p className="text-body font-medium text-content">
                    We found {formatCount(found)} of your {games(drafts.length)}
                    .
                </p>
                <p className="mt-0.5 text-label-sm text-content-muted">
                    They’re all ticked. Check the ones that ask “Is this
                    right?”, and change or untick any we got wrong.
                </p>
            </div>

            <ul className="-mx-2 flex max-h-[50dvh] flex-col overflow-y-auto px-2 in-data-import-page:max-h-none">
                {drafts.slice(0, shown).map((draft) => {
                    const { row, match, game, include } = draft;
                    const swapped = game?.id !== match.game?.id;
                    const unsure = !!game && !match.sure && !swapped;
                    const note = !game
                        ? "Not found"
                        : unsure
                          ? "Is this right?"
                          : match.logged && !swapped
                            ? "On your shelves: only blanks are filled"
                            : null;
                    return (
                        <li
                            key={row.index}
                            className="border-b border-subtle py-2.5 last:border-b-0"
                        >
                            <div className="flex items-center gap-3">
                                <GameCover
                                    coverUrl={game?.coverUrl ?? null}
                                    title={game?.title ?? row.title}
                                    className={cn(
                                        "aspect-3/4 w-9 shrink-0 rounded-xs",
                                        !include && "opacity-50"
                                    )}
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="line-clamp-2 text-body-sm font-medium text-content">
                                        {game ? game.title : row.title}
                                        {game?.releaseDate && (
                                            <span className="font-normal text-content-muted">
                                                {" "}
                                                {releaseYear(game.releaseDate)}
                                            </span>
                                        )}
                                    </p>
                                    {note && (
                                        <p
                                            className={cn(
                                                "text-label-sm",
                                                unsure
                                                    ? "font-medium text-warning"
                                                    : "text-content-muted"
                                            )}
                                        >
                                            {note}
                                        </p>
                                    )}
                                    {game && game.title !== row.title && (
                                        <p className="truncate text-label-sm text-content-muted">
                                            Your sheet says “{row.title}”
                                        </p>
                                    )}
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                        setChanging((was) =>
                                            was === row.index ? null : row.index
                                        )
                                    }
                                    aria-expanded={changing === row.index}
                                    aria-label={`${game ? "Change" : "Search for"} ${row.title}`}
                                >
                                    {!game && (
                                        <Search
                                            size={13}
                                            strokeWidth={2.25}
                                            aria-hidden
                                            className="-ml-0.5"
                                        />
                                    )}
                                    {game ? "Change" : "Search"}
                                </Button>
                                <Toggle
                                    checked={include && !!game}
                                    disabled={!game}
                                    onChange={(on) =>
                                        update(row.index, { include: on })
                                    }
                                    label={`Add ${game?.title ?? row.title}`}
                                    labelPosition="hidden"
                                />
                            </div>
                            {changing === row.index && (
                                <div className="mt-2.5">
                                    <GamePicker
                                        value={null}
                                        autoFocus
                                        inlineResults
                                        placeholder={`Search for ${row.title}`}
                                        onChange={(picked) => {
                                            if (!picked) return;
                                            update(row.index, {
                                                game: {
                                                    id: picked.id,
                                                    title: picked.title,
                                                    coverUrl: picked.coverUrl,
                                                    releaseDate:
                                                        picked.releaseDate ??
                                                        null,
                                                },
                                                include: true,
                                            });
                                            setChanging(null);
                                        }}
                                    />
                                </div>
                            )}
                        </li>
                    );
                })}
                {drafts.length > shown && (
                    <li className="pt-2">
                        <Button
                            variant="ghost"
                            onClick={() => setShown((n) => n + SHOWN_AT_ONCE)}
                            className="w-full"
                        >
                            Show{" "}
                            {formatCount(
                                Math.min(SHOWN_AT_ONCE, drafts.length - shown)
                            )}{" "}
                            more
                        </Button>
                    </li>
                )}
            </ul>

            <div className="flex flex-col-reverse gap-2 border-t border-subtle pt-4 in-data-import-page:sticky in-data-import-page:bottom-0 in-data-import-page:bg-surface in-data-import-page:pb-5 sm:flex-row sm:justify-end">
                <Button
                    variant="secondary"
                    onClick={onBack}
                    disabled={add.isPending}
                    className="w-full sm:w-auto"
                >
                    Back
                </Button>
                <Button
                    onClick={() => add.mutate()}
                    disabled={chosen === 0 || add.isPending}
                    className="w-full sm:w-auto"
                >
                    {add.isPending
                        ? "Importing…"
                        : chosen === 0
                          ? "Tick a game to import it"
                          : `Import ${games(chosen)}`}
                </Button>
            </div>
        </div>
    );
};

export default SheetReview;
