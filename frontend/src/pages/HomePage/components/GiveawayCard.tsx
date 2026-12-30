import { Link } from "react-router-dom";
import { ArrowRight, UserPlus } from "lucide-react";
import { eventPath, GIVEAWAY_INVITE } from "@playrates/shared";
import GiftCard from "../../../components/giveaway/GiftCard";
import GiveawayGround from "../../../components/giveaway/GiveawayGround";
import Ticket from "../../../components/giveaway/Ticket";
import { useNow } from "../../../components/events/useNow";
import { buttonClass } from "../../../components/ui/buttonClass";
import { useAuth } from "../../../contexts/AuthContext";
import { useGiveaway, useMyTickets } from "../../../hooks/queries/useGiveaway";
import { giveawayInvitePath, timeLeft } from "../../../lib/giveaway";

const ACTION = buttonClass(
    "bare",
    "relative w-full shrink-0 border-white bg-white font-semibold text-(--ink-950) hover:bg-white/90 focus-visible:outline-white! lg:w-auto lg:px-5"
);

/** The giveaway on Home: your tickets, how long is left, what could be won,
 *  and the way to another ticket. The card opens the event, and its button opens it with your
 *  invite already up. */
const GiveawayCard = () => {
    const { user } = useAuth();
    const { data: event } = useGiveaway();
    const { data: mine } = useMyTickets(event?.slug);
    const now = useNow(10_000);
    if (!event?.giveaway || !event.endsAt) return null;

    const { drawnAt, drawPrize, invitePrize } = event.giveaway;
    const over = drawnAt !== null || now >= Date.parse(event.endsAt);
    const holds = !!mine && !mine.excluded;
    const line = !over
        ? timeLeft(event.endsAt, now)
        : drawnAt
          ? "The winners are in"
          : "Picking the winners";
    const path = eventPath(event.slug);

    return (
        <section
            aria-labelledby="home-giveaway"
            className="dark group relative isolate flex flex-col gap-4 overflow-hidden rounded-lg p-4 text-white shadow-plate sm:px-6 lg:flex-row lg:items-center lg:gap-6"
        >
            <GiveawayGround />
            {/* The whole card opens the event, under its button. */}
            <Link
                to={path}
                aria-label={event.name}
                className="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
            />
            <div className="pointer-events-none flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
                {!over && holds && (
                    <Ticket
                        count={mine.tickets}
                        className="w-28 shrink-0 sm:w-36 lg:w-40"
                    />
                )}
                <div className="min-w-0">
                    <h2
                        id="home-giveaway"
                        className="font-display text-section text-balance group-hover:underline lg:text-[1.625rem]"
                    >
                        {event.name}
                    </h2>
                    <p className="mt-1 text-body-sm font-semibold text-(--gold-400) tabular-nums sm:text-name">
                        {line}
                    </p>
                </div>
            </div>
            <div className="pointer-events-none grid grid-cols-2 gap-3 sm:max-w-88 lg:flex lg:shrink-0 lg:*:w-28">
                <GiftCard amount={drawPrize} flat />
                <GiftCard amount={invitePrize} flat />
            </div>
            {!over && user && holds ? (
                <Link to={giveawayInvitePath(event.slug)} className={ACTION}>
                    <UserPlus size={17} aria-hidden />
                    {GIVEAWAY_INVITE}
                </Link>
            ) : (
                <Link to={path} className={ACTION}>
                    {drawnAt ? "See who won" : "See the giveaway"}
                    <ArrowRight size={16} aria-hidden />
                </Link>
            )}
        </section>
    );
};

export default GiveawayCard;
