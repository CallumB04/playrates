import type { PaginationState } from "../../../hooks/usePagination";
import Pagination from "../../../components/ui/Pagination";
import { formatCount } from "../../../lib/format";

/** "Entries 1–10 of 42" and the page buttons, under a list of more than
 *  one page. A single page is all on screen already. */
const ListFoot = ({ pagination }: { pagination: PaginationState }) => {
    const { page, perPage, total, pageCount } = pagination;
    if (pageCount <= 1) return null;

    return (
        // On a phone the two don't share a row, and the buttons wrapped
        // to sit off to the left: stacked and centred there instead.
        <div className="mt-3.5 flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap sm:justify-between">
            <p className="text-label text-content-muted">
                Entries {formatCount((page - 1) * perPage + 1)}–
                {formatCount(Math.min(page * perPage, total))} of{" "}
                {formatCount(total)}
            </p>
            <Pagination pagination={pagination} />
        </div>
    );
};

export default ListFoot;
