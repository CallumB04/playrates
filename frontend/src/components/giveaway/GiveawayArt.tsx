import GiftCard from "./GiftCard";
import GiveawayGround from "./GiveawayGround";
import Ticket from "./Ticket";

/** What stands for a giveaway on a tile, where another event has its
 *  artwork: a ticket, or what there is to win. */
const GiveawayArt = ({ prizes }: { prizes?: number[] }) => (
    <span aria-hidden className="absolute inset-0 -z-10">
        <GiveawayGround cell={72} />
        {prizes ? (
            <span className="absolute inset-0 flex items-center gap-2.5 px-4">
                {prizes.map((amount, i) => (
                    <GiftCard
                        key={i}
                        amount={amount}
                        flat
                        className="block flex-1"
                    />
                ))}
            </span>
        ) : (
            <Ticket
                count={1}
                className="absolute top-1/2 left-1/2 w-[62%] -translate-1/2"
            />
        )}
    </span>
);

export default GiveawayArt;
