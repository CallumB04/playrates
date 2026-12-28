import type { AdminRange } from "@playrates/shared";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import { RANGE_CHOICES } from "../lib/adminFormat";

/** The period a page's figures cover: the width of a phone, its own size
 *  from sm. */
const PeriodChoice = ({
    value,
    onChange,
}: {
    value: AdminRange;
    onChange: (range: AdminRange) => void;
}) => (
    <div className="w-full sm:w-auto">
        <SegmentedChoice
            fill
            dense
            label="Period"
            value={value}
            onChange={onChange}
            segments={RANGE_CHOICES}
        />
    </div>
);

export default PeriodChoice;
