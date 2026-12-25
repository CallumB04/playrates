import { useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { MAX_FAVOURITE_GAMES, type Game } from "@playrates/shared";
import Popup from "../../../components/ui/Popup";
import DiscardPopup from "../../../components/ui/DiscardPopup";
import { useDiscardGuard } from "../../../components/ui/useDiscardGuard";
import Button from "../../../components/ui/Button";
import GameCover from "../../../components/game/GameCover";
import GamePicker, {
    type PickedGame,
} from "../../../components/community/GamePicker";
import { useSetFavourites } from "../../../hooks/queries/useFavourites";
import { useNotify } from "../../../contexts/NotificationContext";
import { memberMessage } from "../../../lib/errorMessage";
import { moveItem, rankTone } from "../lib/about";
import { cn } from "../../../lib/cn";

const ICON_BUTTON =
    "relative grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-content-secondary lift before:absolute before:-inset-1.5 before:content-[''] hover:bg-surface-hover hover:text-content disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-brand";

interface FavouritesEditorProps {
    current: Game[];
    onClose: () => void;
}

/** Choose up to six, from anywhere in the catalogue, and put them in order. */
const FavouritesEditor = ({ current, onClose }: FavouritesEditorProps) => {
    const notify = useNotify();
    const save = useSetFavourites();
    const [games, setGames] = useState<PickedGame[]>(() =>
        current.map(({ id, title, coverUrl }) => ({ id, title, coverUrl }))
    );
    const full = games.length >= MAX_FAVOURITE_GAMES;

    const add = (game: PickedGame | null) => {
        if (!game || full || games.some((g) => g.id === game.id)) return;
        setGames([...games, game]);
    };

    const onSave = async () => {
        try {
            await save.mutateAsync(games.map((g) => g.id));
            notify("Favourites saved", "success");
            onClose();
        } catch (error) {
            notify(
                memberMessage(
                    error,
                    "Your favourites didn’t save, please try again"
                ),
                "error"
            );
        }
    };

    const ids = (list: { id: number }[]) => list.map((g) => g.id).join();
    const guard = useDiscardGuard(ids(games) !== ids(current), onClose);

    return (
        <Popup
            onClose={guard.requestClose}
            canClose={guard.canClose}
            titleId="favourites-title"
            width="w-full sm:max-w-lg"
            title="Favourite games"
            blurb={<p>Up to six, shown in this order on your profile.</p>}
            footer={
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                        variant="secondary"
                        onClick={guard.requestClose}
                        className="w-full sm:w-auto"
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={() => void onSave()}
                        disabled={save.isPending}
                        className="w-full sm:w-auto"
                    >
                        {save.isPending ? "Saving…" : "Save favourites"}
                    </Button>
                </div>
            }
        >
            {games.length > 0 && (
                <ol className="mb-4 flex flex-col gap-1">
                    {games.map((game, i) => (
                        <li
                            key={game.id}
                            className="flex items-center gap-3 rounded-sm bg-surface-sunken p-2"
                        >
                            <span
                                className={cn(
                                    "w-6 shrink-0 text-center font-mono text-label-sm font-semibold",
                                    rankTone(i + 1)
                                )}
                            >
                                #{i + 1}
                            </span>
                            <GameCover
                                sizes="32px"
                                coverUrl={game.coverUrl}
                                title={game.title}
                                className="aspect-3/4 w-8 shrink-0 overflow-hidden rounded-xs"
                            />
                            <span className="min-w-0 flex-1 truncate text-body-sm text-content">
                                {game.title}
                            </span>
                            <button
                                type="button"
                                aria-label={`Move ${game.title} up`}
                                disabled={i === 0}
                                onClick={() =>
                                    setGames(moveItem(games, i, i - 1))
                                }
                                className={ICON_BUTTON}
                            >
                                <ArrowUp size={15} aria-hidden />
                            </button>
                            <button
                                type="button"
                                aria-label={`Move ${game.title} down`}
                                disabled={i === games.length - 1}
                                onClick={() =>
                                    setGames(moveItem(games, i, i + 1))
                                }
                                className={ICON_BUTTON}
                            >
                                <ArrowDown size={15} aria-hidden />
                            </button>
                            <button
                                type="button"
                                aria-label={`Remove ${game.title}`}
                                onClick={() =>
                                    setGames(
                                        games.filter((g) => g.id !== game.id)
                                    )
                                }
                                className={ICON_BUTTON}
                            >
                                <X size={15} aria-hidden />
                            </button>
                        </li>
                    ))}
                </ol>
            )}

            <div>
                {full ? (
                    <p className="text-label text-content-muted">
                        That’s six. Remove one to add another.
                    </p>
                ) : (
                    <GamePicker value={null} onChange={add} inlineResults />
                )}
            </div>
            <DiscardPopup guard={guard} />
        </Popup>
    );
};

export default FavouritesEditor;
