import { Link } from "react-router-dom";
import { Crown, Plus } from "lucide-react";
import type { Gaming25Category, Gaming25Pick } from "@playrates/shared";
import { gridCells, type Gaming25Cell } from "../../lib/gaming25";
import { cn } from "../../lib/cn";
import GameCover from "../game/GameCover";

interface Gaming25GridProps {
    picks: Gaming25Pick[];
    /** Its owner's grid: every cell a button that picks for it. */
    onPick?: (category: Gaming25Category) => void;
    className?: string;
}

type Cell = Gaming25Cell<Gaming25Pick["game"]>;

const FOCUS =
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const Cover = ({ cell, onPick }: { cell: Cell; onPick: boolean }) => {
    const shape = cn(
        "aspect-3/4 w-full",
        cell.centre ? "rounded-md" : "rounded-sm"
    );
    return cell.game ? (
        <GameCover
            coverUrl={cell.game.coverUrl}
            title=""
            sizes={cell.centre ? "320px" : "(min-width: 40rem) 160px, 30vw"}
            className={cn(
                shape,
                "shadow-cover",
                cell.centre && "ring-2 ring-medal-gold"
            )}
        />
    ) : (
        /* Dashed and hollow rather than a filled block, so an empty cell
           can't be taken for a cover still loading. */
        <span
            className={cn(
                shape,
                "grid place-items-center border border-dashed text-content-muted",
                cell.centre ? "border-medal-gold" : "border-strong",
                onPick &&
                    "group-hover/cell:border-brand group-hover/cell:text-brand-text"
            )}
        >
            {onPick && <Plus size={cell.centre ? 30 : 20} aria-hidden />}
        </span>
    );
};

/**
 * All 25, the favourite first and four times the size: seven to a row on a
 * wide screen and four on a tablet, both of which it leaves with no gaps.
 * On a phone it has a row to itself, with its name beside it, over the
 * others three to a row.
 */
const Gaming25Grid = ({ picks, onPick, className }: Gaming25GridProps) => {
    const all = gridCells(picks);
    const cells = [
        ...all.filter((cell) => cell.centre),
        ...all.filter((cell) => !cell.centre),
    ];

    return (
        <ol
            aria-label="Gaming 25"
            className={cn(
                "grid grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-4 sm:gap-x-4 sm:gap-y-5 lg:grid-cols-7",
                className
            )}
        >
            {cells.map((cell) => {
                const name = cell.game
                    ? `${cell.label}: ${cell.game.title}`
                    : `${cell.label}: ${onPick ? "choose a game" : "not picked"}`;
                const body = (
                    <>
                        <span
                            className={cn(
                                "relative block w-full",
                                cell.centre && "max-sm:w-[46%] max-sm:shrink-0"
                            )}
                        >
                            <Cover cell={cell} onPick={!!onPick} />
                            {cell.centre && (
                                <span
                                    aria-hidden
                                    className="absolute -top-2.5 -left-2.5 grid size-9 place-items-center rounded-sm bg-medal-gold text-surface-raised shadow-solid"
                                >
                                    <Crown size={19} strokeWidth={2.5} />
                                </span>
                            )}
                        </span>
                        <span
                            className={cn(
                                "min-w-0",
                                cell.centre
                                    ? "flex flex-col gap-1 sm:pt-3"
                                    : "line-clamp-2 pt-2 text-label-sm hyphens-auto text-content-secondary sm:text-label"
                            )}
                        >
                            {cell.centre ? (
                                <>
                                    <span className="text-label text-accent-content">
                                        {cell.label}
                                    </span>
                                    <span className="line-clamp-3 font-display text-section text-content sm:line-clamp-1">
                                        {cell.game?.title ??
                                            (onPick
                                                ? "Choose a game"
                                                : "Not picked")}
                                    </span>
                                </>
                            ) : (
                                cell.label
                            )}
                        </span>
                    </>
                );
                const cellClass = cn(
                    "group/cell flex h-full w-full rounded-sm text-left",
                    cell.centre
                        ? "items-center gap-4 max-sm:mb-1 sm:flex-col sm:items-stretch sm:gap-0"
                        : "flex-col",
                    FOCUS
                );
                const press = "lift hover:-translate-y-0.5";

                return (
                    <li
                        key={cell.category}
                        data-centre={cell.centre || undefined}
                        className={
                            cell.centre
                                ? "col-span-3 sm:col-span-2 sm:row-span-2"
                                : undefined
                        }
                    >
                        {onPick ? (
                            <button
                                type="button"
                                onClick={() => onPick(cell.category)}
                                aria-label={name}
                                className={cn(
                                    cellClass,
                                    press,
                                    "cursor-pointer"
                                )}
                            >
                                {body}
                            </button>
                        ) : cell.game ? (
                            <Link
                                to={`/game/${cell.game.id}`}
                                aria-label={name}
                                className={cn(cellClass, press)}
                            >
                                {body}
                            </Link>
                        ) : (
                            <div aria-label={name} className={cellClass}>
                                {body}
                            </div>
                        )}
                    </li>
                );
            })}
        </ol>
    );
};

export default Gaming25Grid;
