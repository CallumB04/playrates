import BrandPattern from "../ui/BrandPattern";
import { cn } from "../../lib/cn";

/** The purple a giveaway is on wherever it's shown: the logo's pattern in
 *  tones close enough to put words over. It fills its box, behind it. */
const GiveawayGround = ({
    cell = 96,
    className,
}: {
    cell?: number;
    className?: string;
}) => (
    <span aria-hidden className={cn("absolute inset-0 -z-10", className)}>
        <BrandPattern
            lit="none"
            cell={cell}
            className="brand-ground [--mark-deep:#6440e6]! [--mark-light:#7150f3]!"
        />
    </span>
);

export default GiveawayGround;
