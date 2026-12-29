import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    CalendarClock,
    Lock,
    LockOpen,
    RotateCcw,
    ScrollText,
    Ticket as TicketIcon,
    UserPlus,
    type LucideIcon,
} from "lucide-react";
import {
    eventTrail,
    giveawayRules,
    GIVEAWAY_WORDS,
    pounds,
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
import Progress from "../../../components/ui/Progress";
import { useAccountForm } from "../../../contexts/AccountFormContext";
import { useAuth } from "../../../contexts/AuthContext";
import { useMyTickets } from "../../../hooks/queries/useGiveaway";
import { formatCount, formatWeekdayTime, plural } from "../../../lib/format";
import {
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

/** Your ticket, and what it means: how many are yours out of how many. */
const Yours = ({
    giveaway,
    mine,
    name,
}: {
    giveaway: GiveawayDetail;
    mine: GiveawayStanding | null | undefined;
    name: string | null;
}) => {
    const count = mine?.tickets ?? 1;
    return (
        <div className="flex w-full max-w-[460px] flex-col gap-4 lg:justify-self-end">
            <Ticket
                count={count}
                stub={name ?? "You"}
                className="w-full drop-shadow-[0_14px_28px_rgb(20_5_60/0.35)]"
            />
            <p className="text-center text-body-sm text-balance text-content-secondary">
                {mine?.excluded ? (
                    "This account can’t win."
                ) : mine ? (
                    <>
                        You have{" "}
                        <b className="font-semibold text-content">
                            {ticketsOf(count)}
                        </b>{" "}
                        out of{" "}
                        <b className="font-semibold text-content">
                            {formatCount(giveaway.tickets)}
                        </b>
                        . Each one is a chance to win.
                    </>
                ) : (
                    <>
                        <b className="font-semibold text-content">
                            {formatCount(giveaway.entrants)}{" "}
                            {plural(giveaway.entrants, "person", "people")}
                        </b>{" "}
                        in, with{" "}
                        <b className="font-semibold text-content">
                            {ticketsOf(giveaway.tickets)}
                        </b>{" "}
                        between them.
                    </>
                )}
            </p>
        </div>
    );
};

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
    // An email's button lands here with the invite already up.
    const [asked, setAsked] = useState(params.has("invite"));
    if (asked && user) {
        setAsked(false);
        invite.open();
        setParams({}, { replace: true });
    }
    const now = useNow();
    return (
        <>
            <header className="grid items-end gap-x-16 gap-y-9 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <div className="flex flex-col">
                    <Breadcrumbs trail={eventTrail(event)} />
                    <h1 className="mt-3 font-display text-display text-balance text-content on-backdrop">
                        {event.name}
                    </h1>
                    <p className="mt-3 max-w-[46ch] text-body text-content-secondary lg:text-[1.125rem] lg:leading-relaxed">
                        {GIVEAWAY_WORDS.thanks}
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
                            {user ? "Invite your friends" : "Join PlayRates"}
                        </Button>
                        <Rules event={event} />
                    </div>
                </div>
                <Yours
                    giveaway={giveaway}
                    mine={user ? mine : null}
                    name={user?.username ?? null}
                />
            </header>
            {invite.sheet}
            <section
                aria-label="What you can win"
                className="grid gap-x-16 gap-y-8 sm:grid-cols-2"
            >
                <Prize amount={giveaway.drawPrize}>
                    Picked at random from every ticket
                </Prize>
                <Prize amount={giveaway.invitePrize}>
                    Most friends invited during the giveaway
                </Prize>
            </section>
        </>
    );
};

const Prize = ({
    amount,
    children,
}: {
    amount: number;
    children: ReactNode;
}) => (
    <div className="flex items-center gap-5 lg:gap-8">
        <GiftCard amount={amount} className="w-[44%] max-w-[250px] shrink-0" />
        <h2 className="font-display text-section text-balance text-content lg:text-[1.75rem]">
            {children}
        </h2>
    </div>
);

const Won = ({
    winner,
    amount,
    how,
}: {
    winner: GiveawayWinner | null;
    amount: number;
    how: string;
}) => {
    if (!winner) return null;
    const { person } = winner;
    return (
        <div className="flex items-center gap-5 lg:gap-8">
            <div className="shrink-0 *:size-24! lg:*:size-36!">
                <WinnerFace person={person} variant="match" />
            </div>
            <div className="min-w-0">
                <h2 className="font-display text-title wrap-anywhere text-content lg:text-display">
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
                </h2>
                <p className="mt-2 font-display text-name font-semibold text-accent-content lg:text-section">
                    {pounds(amount)} Steam gift card
                </p>
                <p className="mt-1 text-body-sm text-content-secondary lg:text-body">
                    {how}
                </p>
            </div>
        </div>
    );
};

const Over = ({
    event,
    giveaway,
    onWatch,
}: {
    event: EventDetail;
    giveaway: GiveawayDetail;
    onWatch: () => void;
}) => {
    const { draw, invites } = giveaway.winners;
    return (
        <header className="flex flex-col">
            <Breadcrumbs trail={eventTrail(event)} />
            <h1 className="mt-3 font-display text-display text-balance text-content on-backdrop">
                {draw || invites ? "The winners" : event.name}
            </h1>
            <p className="mt-3 max-w-[52ch] text-body text-content-secondary lg:text-[1.125rem] lg:leading-relaxed">
                {draw || invites
                    ? `Thank you to all ${formatCount(giveaway.entrants)} of you who took part in our ${event.name}.`
                    : "The giveaway has finished. We’re picking the winners now."}
            </p>
            <div className="mt-10 grid gap-x-16 gap-y-9 lg:mt-12 lg:grid-cols-2">
                <Won
                    winner={draw}
                    amount={giveaway.drawPrize}
                    how={`Picked at random from ${ticketsOf(giveaway.tickets)}`}
                />
                <Won
                    winner={invites}
                    amount={giveaway.invitePrize}
                    how={`Most friends invited, with ${formatCount(invites?.friends ?? 0)}`}
                />
            </div>
            <div className="mt-9 flex gap-6">
                {draw && (
                    <button type="button" onClick={onWatch} className={QUIET}>
                        <RotateCcw size={14} aria-hidden />
                        Watch the spin again
                    </button>
                )}
                <Rules event={event} />
            </div>
        </header>
    );
};

const Goal = ({ giveaway }: { giveaway: GiveawayDetail }) => {
    const { goal, members } = giveaway;
    const reached = members >= goal;
    const Icon = reached ? LockOpen : Lock;
    return (
        <section
            aria-labelledby="giveaway-goal"
            className="flex flex-col gap-4"
        >
            <h2
                id="giveaway-goal"
                className="flex items-center gap-3 font-display text-section text-balance text-content"
            >
                <Icon
                    size={20}
                    aria-hidden
                    className="shrink-0 text-content-muted"
                />
                {reached
                    ? `We hit ${formatCount(goal)} members, so there’s a surprise on the way for everyone`
                    : `If we hit ${formatCount(goal)} members, there’s a surprise for everyone`}
            </h2>
            <Progress
                value={members / goal}
                label={`${formatCount(members)} of ${formatCount(goal)} members`}
            />
            <p className="text-body-sm text-content-secondary tabular-nums">
                {formatCount(members)} of {formatCount(goal)} members
            </p>
        </section>
    );
};

/**
 * A giveaway's page: what it is and your ticket, what there is to win, who
 * has invited the most, and the surprise. Once it's over the winners take
 * the top, and for a few days it opens on the wheel.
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
                    onWatch={() => setWatching(true)}
                />
            ) : (
                <Open event={event} giveaway={giveaway} mine={mine} />
            )}
            <Board giveaway={giveaway} mine={mine ?? null} />
            <Goal giveaway={giveaway} />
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
