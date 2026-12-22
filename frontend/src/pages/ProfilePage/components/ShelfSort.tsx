import { ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
import type { GameLogSort, GameStatus, SortDirection } from "@playrates/shared";
import Dropdown from "../../../components/ui/Dropdown";
import Field from "../../../components/ui/Field";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import { directionLabel, shelfSortOptions } from "../lib/shelfSort";

interface ShelfSortProps {
    sort: GameLogSort;
    direction: SortDirection;
    /** Only to word the rating option, which is not "yours" on someone
     *  else's profile. */
    isMyAccount: boolean;
    shelf: GameStatus;
    onChange: (next: { sort?: GameLogSort; direction?: SortDirection }) => void;
    /** Among the fields of the filters' sheet: labelled as they are, and
     *  the direction spelled out, as there's the room. */
    inForm?: boolean;
}

/**
 * What the shelf is ordered by, and which way round. The direction is a
 * toggle rather than twelve menu entries — every sort has both, and the pair
 * reads as one control.
 */
const ShelfSort = ({
    sort,
    direction,
    isMyAccount,
    shelf,
    onChange,
    inForm = false,
}: ShelfSortProps) => {
    const flipped = direction === "asc";
    const Arrow = flipped ? ArrowUpNarrowWide : ArrowDownWideNarrow;
    const options = shelfSortOptions(isMyAccount, shelf).map((option) => ({
        value: option.value,
        label: option.label,
    }));

    if (inForm) {
        return (
            <>
                <Field label="Sort by">
                    {({ id }) => (
                        <Dropdown
                            id={id}
                            options={options}
                            value={sort}
                            onChange={(value) =>
                                onChange({ sort: value as GameLogSort })
                            }
                        />
                    )}
                </Field>
                <SegmentedChoice
                    label="Order"
                    fill
                    segments={(["desc", "asc"] as const).map((value) => ({
                        value,
                        label: directionLabel(sort, value),
                        icon:
                            value === "asc"
                                ? ArrowUpNarrowWide
                                : ArrowDownWideNarrow,
                    }))}
                    value={direction}
                    onChange={(value) => onChange({ direction: value })}
                />
            </>
        );
    }

    return (
        // Room for "Sort by" and "PlayRates average" uncut: a phone too
        // narrow for them beside Filters puts the sort on a line of its own.
        <div className="flex min-w-68 flex-1 items-center gap-2 sm:min-w-0 sm:flex-none">
            <Dropdown
                options={options}
                value={sort}
                onChange={(value) => onChange({ sort: value as GameLogSort })}
                aria-label={`Sort by: ${options.find((o) => o.value === sort)?.label}`}
                lead="Sort by"
                className="min-w-0 flex-1 sm:w-56 sm:flex-none"
            />
            <button
                type="button"
                onClick={() =>
                    onChange({ direction: flipped ? "desc" : "asc" })
                }
                /* The wording changes with the sort — "A to Z" and "Highest
                   first" are the same direction but not the same sentence. */
                aria-label={`Sort order: ${directionLabel(sort, direction)}`}
                title={directionLabel(sort, direction)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-subtle bg-surface-raised text-content-secondary lift hover:border-strong hover:text-content"
            >
                <Arrow size={16} aria-hidden />
            </button>
        </div>
    );
};

export default ShelfSort;
