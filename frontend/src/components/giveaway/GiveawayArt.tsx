import BrandPattern from "../ui/BrandPattern";
import Ticket from "./Ticket";

/** What stands for a giveaway where another event has its artwork. */
const GiveawayArt = ({ small = false }: { small?: boolean }) => (
    <span aria-hidden className="absolute inset-0 -z-10">
        <BrandPattern
            lit="none"
            cell={small ? 72 : 130}
            className="brand-ground [--mark-deep:#6440e6]! [--mark-light:#7150f3]!"
        />
        <Ticket
            count={1}
            className={
                small
                    ? "absolute top-1/2 left-1/2 w-[62%] -translate-1/2"
                    : "absolute top-8 right-8 w-[42%] max-w-[440px] max-sm:top-6 max-sm:left-5 max-sm:w-[70%]"
            }
        />
    </span>
);

export default GiveawayArt;
