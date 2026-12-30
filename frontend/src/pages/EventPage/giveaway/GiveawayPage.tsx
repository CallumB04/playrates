import { useEffect, useState, type ReactNode } from "react";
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
import CountdownUnits from "../../../components/events/CountdownUnits";
import { useNow } from "../../../components/events/useNow";
import Breadcrumbs from "../../../components/ui/Breadcrumbs";
import Button from "../../../components/ui/Button";
import Popup from "../../../components/ui/Popup";
import { useAccountForm } from "../../../contexts/AccountFormContext";
import { useAuth } from "../../../contexts/AuthContext";
import { useMyTickets } from "../../../hooks/queries/useGiveaway";
import { cn } from "../../../lib/cn";
import { countdownParts } from "../../../lib/events";
import {
    formatCount,
    formatCountOf,
    formatWeekdayTime,
} from "../../../lib/format";
import {
    inviteDue,
    noteInvite,
    noteWheel,
    timeLeft,
    wheelDue,
} from "../../../lib/giveaway";
import { profilePath } from "../../../lib/profilePaths";
import Board from "./Board";
import Entrants from "./Entrants";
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

/** Beside the count where there's room, and up at the top where there isn't. */
const Timer = ({
    left,
    className,
}: {
    left: ReturnType<typeof countdownParts>;
    className?: string;
}) =>
    left && (
        <CountdownUnits
            left={left}
            label="Ends in"
            size="xl"
            className={cn(
                "shrink-0 border-strong! bg-surface! *:py-3 sm:*:min-w-24",
                className
            )}
        />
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
    const { open } = invite;
    // Up already for whoever pressed a button that says so, and for anyone
    // on their first look: inviting is how it's won.
    const userId = user?.id;
    useEffect(() => {
        if (!userId) return;
        const pressed = params.has("invite");
        if (!pressed && !inviteDue(event.slug, userId)) return;
        open();
        noteInvite(event.slug, userId);
        if (pressed) setParams({}, { replace: true });
    }, [userId, event.slug, params, setParams, open]);
    const now = useNow();
    const left = countdownParts(event.endsAt!, now);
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
                    <Timer
                        left={left}
                        className="mt-6 sm:self-start xl:hidden"
                    />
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
                <div className="w-full sm:max-w-80 lg:max-w-[21rem] lg:justify-self-end">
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
            <Prize id="giveaway-draw" amount={giveaway.drawPrize}>
                <div className="flex items-start justify-between gap-10">
                    <Entrants id="giveaway-draw" count={giveaway.entrants} />
                    <Timer left={left} className="max-xl:hidden" />
                </div>
            </Prize>
            <Prize id="giveaway-board" amount={giveaway.invitePrize}>
                <h2
                    id="giveaway-board"
                    className="mb-5 font-display text-section text-content sm:mb-6 sm:text-[2rem] sm:leading-tight"
                >
                    Most friends invited
                </h2>
                <Board giveaway={giveaway} mine={mine ?? null} />
            </Prize>
        </>
    );
};

/** One of the two prizes: its card, and where it stands. On a phone the two
 *  are a panel each, the gift card its top, or one prize runs into the next. */
const Prize = ({
    id,
    amount,
    children,
}: {
    /** Its heading's. */
    id: string;
    amount: number;
    children: ReactNode;
}) => (
    <section
        aria-labelledby={id}
        className="grid gap-x-8 max-sm:overflow-hidden max-sm:rounded-lg max-sm:border max-sm:border-subtle max-sm:bg-surface-raised sm:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-14"
    >
        <GiftCard amount={amount} banner />
        <div className="min-w-0 max-sm:p-4 max-sm:pb-5">{children}</div>
    </section>
);

/** A prize once it's won: its card, and who has it. */
const Won = ({
    id,
    amount,
    title,
    line,
    winners,
}: {
    id: string;
    amount: number;
    title: string;
    line?: string | false;
    winners: { winner: GiveawayWinner; how?: string }[];
}) => (
    <section
        aria-labelledby={id}
        className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-7"
    >
        <GiftCard amount={amount} />
        <div className="min-w-0">
            <h2 id={id} className="text-body-sm text-content-secondary">
                {title}
            </h2>
            <ul className="mt-3 flex flex-col gap-3">
                {winners.map(({ winner: { person }, how }, i) => (
                    <li key={i} className="flex items-center gap-3">
                        <span className="shrink-0 *:size-11! sm:*:size-14!">
                            <WinnerFace person={person} variant="review" />
                        </span>
                        <span className="min-w-0">
                            <span className="block font-display text-name font-semibold wrap-anywhere text-accent-content sm:text-section">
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
                            </span>
                            {how && (
                                <span className="block text-body-sm text-content-secondary">
                                    {how}
                                </span>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
            {line && (
                <p className="mt-3 text-body-sm text-content-secondary">
                    {line}
                </p>
            )}
        </div>
    </section>
);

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
            <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
                <Won
                    id="giveaway-draw"
                    amount={giveaway.drawPrize}
                    title="Picked at random"
                    winners={
                        draw
                            ? [
                                  {
                                      winner: draw,
                                      how: `Out of ${formatCountOf(giveaway.entrants, "person", "people")}`,
                                  },
                              ]
                            : []
                    }
                />
                <Won
                    id="giveaway-invites"
                    amount={giveaway.invitePrize}
                    title="Most friends invited"
                    line={
                        invites.length > 1 &&
                        `Level, so they get a ${giftCard(giveaway.invitePrize)} each`
                    }
                    winners={invites.map((winner) => ({
                        winner,
                        how: `${formatCountOf(winner.friends, "friend")} invited`,
                    }))}
                />
            </div>
            {giveaway.board.length > 0 && (
                <section aria-labelledby="giveaway-board">
                    <h2
                        id="giveaway-board"
                        className="mb-6 font-display text-section text-content sm:text-[2rem] sm:leading-tight"
                    >
                        Top 3 for friends invited
                    </h2>
                    <Board giveaway={giveaway} mine={mine ?? null} topOnly />
                </section>
            )}
        </>
    );
};

/**
 * A giveaway's page: what it is and your ticket, then a section for each
 * prize, the draw with how many are in it and the friends invited with who
 * has the most. Once it's over the winners are at the top, and for a few
 * days the page opens on the wheel.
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
