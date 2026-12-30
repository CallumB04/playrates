import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    CalendarClock,
    RotateCcw,
    ScrollText,
    Ticket as TicketIcon,
    UserPlus,
    type LucideIcon,
} from "lucide-react";
import {
    eventTrail,
    giveawayRules,
    GIVEAWAY_INVITE,
    giftCard,
    type EventDetail,
    type GiveawayDetail,
    type GiveawayStanding,
    type GiveawayWinner,
} from "@playrates/shared";
import { BrandBackdrop } from "../../../components/layout/PageBackdrop";
import GiftCard from "../../../components/giveaway/GiftCard";
import Ticket from "../../../components/giveaway/Ticket";
import { useInviteFor } from "../../../components/progress/useInviteFor";
import { useNow } from "../../../components/events/useNow";
import Breadcrumbs from "../../../components/ui/Breadcrumbs";
import Button from "../../../components/ui/Button";
import Popup from "../../../components/ui/Popup";
import { useAccountForm } from "../../../contexts/AccountFormContext";
import { useAuth } from "../../../contexts/AuthContext";
import { useMyTickets } from "../../../hooks/queries/useGiveaway";
import { cn } from "../../../lib/cn";
import { formatCount, formatWeekdayTime, plural } from "../../../lib/format";
import {
    inviteDue,
    noteInvite,
    noteWheel,
    ticketsOf,
    timeLeft,
    wheelDue,
} from "../../../lib/giveaway";
import { profilePath } from "../../../lib/profilePaths";
import Board from "./Board";
import Wheel from "./Wheel";
import WinnerFace from "./WinnerFace";

const QUIET =
    "relative inline-flex w-fit cursor-pointer items-center gap-1.5 text-label text-content-muted before:absolute before:-inset-2.5 before:content-[''] hover:text-content";

const Rules = ({ event }: { event: EventDetail }) => {
    const [open, setOpen] = useState(false);
    const { drawPrize, invitePrize } = event.giveaway!;
    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={QUIET}
            >
                <ScrollText size={14} aria-hidden />
                Rules
            </button>
            {open && (
                <Popup
                    onClose={() => setOpen(false)}
                    titleId="giveaway-rules"
                    title="Giveaway rules"
                    tone="plain"
                    width="w-full sm:max-w-[520px]"
                >
                    <ul className="flex list-disc flex-col gap-3 pl-5 text-body-sm text-content-secondary marker:text-content-muted">
                        {giveawayRules({
                            drawPrize,
                            invitePrize,
                            startsAt: event.startsAt,
                            endsAt: event.endsAt!,
                        }).map((rule) => (
                            <li key={rule}>{rule}</li>
                        ))}
                    </ul>
                </Popup>
            )}
        </>
    );
};

const Point = ({
    icon: Icon,
    children,
}: {
    icon: LucideIcon;
    children: ReactNode;
}) => (
    <li className="flex items-start gap-3 text-body text-content-secondary">
        <Icon
            size={20}
            aria-hidden
            className="mt-[0.15em] shrink-0 text-accent-content"
        />
        <span>{children}</span>
    </li>
);

const Open = ({
    event,
    giveaway,
    mine,
}: {
    event: EventDetail;
    giveaway: GiveawayDetail;
    mine: GiveawayStanding | null | undefined;
}) => {
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const [params, setParams] = useSearchParams();
    const invite = useInviteFor(user);
    // Up already for whoever pressed a button that says so, and for anyone
    // on their first look: inviting is how it's won.
    const [asked, setAsked] = useState(
        () => params.has("invite") || inviteDue(event.slug)
    );
    if (asked && user) {
        setAsked(false);
        invite.open();
        noteInvite(event.slug);
        if (params.has("invite")) setParams({}, { replace: true });
    }
    const now = useNow();
    const out = !!user && !!mine?.excluded;
    return (
        <>
            <header className="grid items-center gap-x-16 gap-y-9 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <div className="flex flex-col">
                    <Breadcrumbs trail={eventTrail(event)} />
                    <h1 className="mt-3 font-display text-display text-balance text-content on-backdrop">
                        {event.name}
                    </h1>
                    <p className="mt-3 max-w-[46ch] text-body text-content-secondary lg:text-[1.125rem] lg:leading-relaxed">
                        {event.tagline}
                    </p>
                    <ul className="mt-6 flex flex-col gap-3">
                        <Point icon={TicketIcon}>
                            Every member gets 1 free ticket
                        </Point>
                        <Point icon={UserPlus}>
                            Every friend you invite is another ticket
                        </Point>
                        <Point icon={CalendarClock}>
                            {timeLeft(event.endsAt!, now)}, on{" "}
                            {formatWeekdayTime(event.endsAt!)}
                        </Point>
                    </ul>
                    <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                        <Button
                            size="lg"
                            onClick={user ? invite.open : openSignup}
                            className="w-full sm:w-auto sm:min-w-64"
                        >
                            <UserPlus size={18} aria-hidden />
                            {!user
                                ? "Join PlayRates"
                                : out
                                  ? "Invite friends"
                                  : GIVEAWAY_INVITE}
                        </Button>
                        <Rules event={event} />
                    </div>
                </div>
                <div className="w-full max-w-52 sm:max-w-64 lg:max-w-[21rem] lg:justify-self-end">
                    <Ticket
                        count={out ? 0 : (mine?.tickets ?? 1)}
                        stub={user?.username ?? "You"}
                        className="drop-shadow-[0_14px_28px_rgb(20_5_60/0.35)]"
                    />
                    {out && (
                        <p className="mt-3 text-body-sm text-content-secondary">
                            This account isn’t in the random draw.
                        </p>
                    )}
                </div>
            </header>
            {invite.sheet}
            <Prize
                id="giveaway-draw"
                amount={giveaway.drawPrize}
                title={`${formatCount(giveaway.entrants)} ${plural(giveaway.entrants, "person", "people")} entered`}
                line="One ticket is picked at random"
            />
            <Prize
                id="giveaway-board"
                amount={giveaway.invitePrize}
                title="Most friends invited"
            >
                <Board giveaway={giveaway} mine={mine ?? null} />
            </Prize>
        </>
    );
};

/** One of the two prizes: its card, how it's won, and where it stands. */
const Prize = ({
    id,
    amount,
    title,
    line,
    children,
}: {
    id: string;
    amount: number;
    title: ReactNode;
    line?: ReactNode;
    children?: ReactNode;
}) => (
    <section
        aria-labelledby={id}
        className={cn(
            "grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-5 gap-y-7 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-14",
            // The card beside all of it, rather than the title alone.
            !!children && "lg:grid-rows-[auto_1fr] lg:items-start"
        )}
    >
        <GiftCard
            amount={amount}
            className={children ? "lg:row-span-2" : undefined}
        />
        <div>
            <h2
                id={id}
                className="font-display text-section text-balance text-content sm:text-title"
            >
                {title}
            </h2>
            {line && (
                <p className="mt-1.5 text-body-sm text-pretty text-content-secondary sm:text-body">
                    {line}
                </p>
            )}
        </div>
        {children && (
            <div className="col-span-full lg:col-span-1 lg:col-start-2">
                {children}
            </div>
        )}
    </section>
);

const Won = ({ winner, how }: { winner: GiveawayWinner; how?: string }) => {
    const { person } = winner;
    return (
        <div className="flex items-center gap-4 lg:gap-6">
            <div className="shrink-0 *:size-20! lg:*:size-28!">
                <WinnerFace person={person} variant="match" />
            </div>
            <div className="min-w-0">
                <h3 className="font-display text-title wrap-anywhere text-accent-content">
                    {person.open && person.username ? (
                        <Link
                            to={profilePath(person.username)}
                            className="hover:underline"
                        >
                            {person.username}
                        </Link>
                    ) : (
                        (person.username ?? "A member")
                    )}
                </h3>
                {how && (
                    <p className="mt-1 text-body-sm text-content-secondary lg:text-body">
                        {how}
                    </p>
                )}
            </div>
        </div>
    );
};

const Over = ({
    event,
    giveaway,
    mine,
    onWatch,
}: {
    event: EventDetail;
    giveaway: GiveawayDetail;
    mine: GiveawayStanding | null | undefined;
    onWatch: () => void;
}) => {
    const { draw, invites } = giveaway.winners;
    const won = !!draw || invites.length > 0;
    return (
        <>
            <header className="flex flex-col">
                <Breadcrumbs trail={eventTrail(event)} />
                <h1 className="mt-3 font-display text-display text-balance text-content on-backdrop">
                    {won ? "The winners" : event.name}
                </h1>
                <p className="mt-3 max-w-[52ch] text-body text-content-secondary lg:text-[1.125rem] lg:leading-relaxed">
                    {won
                        ? `Thank you to all ${formatCount(giveaway.entrants)} of you who took part in our ${event.name}.`
                        : "The giveaway has finished. We’re picking the winners now."}
                </p>
                <div className="mt-5 flex gap-6">
                    {draw && (
                        <button
                            type="button"
                            onClick={onWatch}
                            className={QUIET}
                        >
                            <RotateCcw size={14} aria-hidden />
                            Watch the spin again
                        </button>
                    )}
                    <Rules event={event} />
                </div>
            </header>
            <Prize
                id="giveaway-draw"
                amount={giveaway.drawPrize}
                title="Picked at random"
                line={
                    giveaway.tickets !== null &&
                    `From ${ticketsOf(giveaway.tickets)}`
                }
            >
                {draw && <Won winner={draw} />}
            </Prize>
            <Prize
                id="giveaway-board"
                amount={giveaway.invitePrize}
                title="Most friends invited"
                line={
                    invites.length > 1 &&
                    `Level at the top, so they get a ${giftCard(giveaway.invitePrize)} each`
                }
            >
                <div className="flex flex-col gap-9">
                    {invites.length > 0 && (
                        <div className="flex flex-wrap gap-x-14 gap-y-6">
                            {invites.map((winner, i) => (
                                <Won
                                    key={i}
                                    winner={winner}
                                    how={`${formatCount(winner.friends)} ${plural(winner.friends, "friend")}`}
                                />
                            ))}
                        </div>
                    )}
                    <div>
                        <Board giveaway={giveaway} mine={mine ?? null} />
                    </div>
                </div>
            </Prize>
        </>
    );
};

/**
 * A giveaway's page: what it is and your ticket, then a section for each
 * prize, the draw with how many are in it and the friends invited with who
 * has the most. Once it's over each has its winner, and for a few days the
 * page opens on the wheel.
 */
const GiveawayPage = ({
    event,
    giveaway,
}: {
    event: EventDetail;
    giveaway: GiveawayDetail;
}) => {
    const { data: mine } = useMyTickets(event.slug);
    const over =
        giveaway.drawnAt !== null || Date.now() >= Date.parse(event.endsAt!);
    const { draw } = giveaway.winners;
    const [watching, setWatching] = useState(
        () =>
            draw !== null &&
            giveaway.drawnAt !== null &&
            wheelDue(giveaway.drawnAt, Date.now())
    );
    return (
        <article className="flex flex-col gap-14 pt-6 sm:pt-14 lg:gap-20 lg:pt-20">
            <BrandBackdrop />
            {over ? (
                <Over
                    event={event}
                    giveaway={giveaway}
                    mine={mine}
                    onWatch={() => setWatching(true)}
                />
            ) : (
                <Open event={event} giveaway={giveaway} mine={mine} />
            )}
            {watching && draw && (
                <Wheel
                    giveaway={giveaway}
                    winner={draw}
                    onClose={() => {
                        noteWheel(giveaway.drawnAt!);
                        setWatching(false);
                    }}
                />
            )}
        </article>
    );
};

export default GiveawayPage;
