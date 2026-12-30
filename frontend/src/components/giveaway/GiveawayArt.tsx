import GiveawayGround from "./GiveawayGround";
import Ticket from "./Ticket";

/** What stands for a giveaway on a tile, where another event has its
 *  artwork. */
const GiveawayArt = () => (
    <span aria-hidden className="absolute inset-0 -z-10">
        <GiveawayGround cell={72} />
        <Ticket
            count={1}
            className="absolute top-1/2 left-1/2 w-[62%] -translate-1/2"
        />
    </span>
);

export default GiveawayArt;
