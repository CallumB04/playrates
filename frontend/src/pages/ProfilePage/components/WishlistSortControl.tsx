import { ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
import type { SortDirection } from "@playrates/shared";
import Dropdown from "../../../components/ui/Dropdown";
import Field from "../../../components/ui/Field";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import {
    WISHLIST_DIRECTION_LABELS,
    WISHLIST_SORTS,
    WISHLIST_SORT_LABELS,
    type WishlistSort,
} from "../lib/wishlist";

interface WishlistSortControlProps {
    sort: WishlistSort;
    direction: SortDirection;
    isMyAccount: boolean;
    onChange: (sort: WishlistSort) => void;
    onDirection: (direction: SortDirection) => void;
    /** Among the fields of the filters' sheet, labelled as they are. */
    inForm?: boolean;
}

/** The wishlist's own sorts, its owner's order first, and which way round,
 *  as the other shelves have it: their order read from the bottom is the
 *  games they want least first. */
const WishlistSortControl = ({
    sort,
    direction,
    isMyAccount,
    onChange,
    onDirection,
    inForm = false,
}: WishlistSortControlProps) => {
    const options = WISHLIST_SORTS.map((value) => ({
        value,
        label:
            value === "rank" && !isMyAccount
                ? "Their order"
                : WISHLIST_SORT_LABELS[value],
    }));
    const change = (value: string) => onChange(value as WishlistSort);
    const flipped = direction === "asc";
    const Arrow = flipped ? ArrowUpNarrowWide : ArrowDownWideNarrow;
    const label = WISHLIST_DIRECTION_LABELS[sort][direction];

    if (inForm) {
        return (
            <>
                <Field label="Sort by">
                    {({ id }) => (
                        <Dropdown
                            id={id}
                            options={options}
                            value={sort}
                            onChange={change}
                        />
                    )}
                </Field>
                <SegmentedChoice
                    label="Order"
                    fill
                    segments={(["desc", "asc"] as const).map((value) => ({
                        value,
                        label: WISHLIST_DIRECTION_LABELS[sort][value],
                        icon:
                            value === "asc"
                                ? ArrowUpNarrowWide
                                : ArrowDownWideNarrow,
                    }))}
                    value={direction}
                    onChange={onDirection}
                />
            </>
        );
    }

    return (
        <div className="flex min-w-68 flex-1 items-center gap-2 sm:min-w-0 sm:flex-none">
            <Dropdown
                options={options}
                value={sort}
                onChange={change}
                aria-label={`Sort by: ${options.find((o) => o.value === sort)?.label}`}
                lead="Sort by"
                className="min-w-0 flex-1 sm:w-56 sm:flex-none"
            />
            <button
                type="button"
                onClick={() => onDirection(flipped ? "desc" : "asc")}
                aria-label={`Sort order: ${label}`}
                title={label}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-subtle bg-surface-raised text-content-secondary lift hover:border-strong hover:text-content"
            >
                <Arrow size={16} aria-hidden />
            </button>
        </div>
    );
};

export default WishlistSortControl;
