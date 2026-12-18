import Dropdown from "../../../components/ui/Dropdown";
import Field from "../../../components/ui/Field";
import {
    WISHLIST_SORTS,
    WISHLIST_SORT_LABELS,
    type WishlistSort,
} from "../lib/wishlist";

interface WishlistSortControlProps {
    sort: WishlistSort;
    isMyAccount: boolean;
    onChange: (sort: WishlistSort) => void;
    /** Among the fields of the filters' sheet, labelled as they are. */
    inForm?: boolean;
}

/** The wishlist's own sorts: its owner's order first. No direction toggle —
 *  an order read backwards isn't anyone's. */
const WishlistSortControl = ({
    sort,
    isMyAccount,
    onChange,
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
    return inForm ? (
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
    ) : (
        <Dropdown
            options={options}
            value={sort}
            onChange={change}
            aria-label="Sort by"
            lead="Sort by"
            className="min-w-52 flex-1 sm:w-56 sm:flex-none"
        />
    );
};

export default WishlistSortControl;
