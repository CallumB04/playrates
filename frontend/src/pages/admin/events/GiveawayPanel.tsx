import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import {
    pounds,
    type AdminGiveawayWinner,
    type EventDetail,
    type GiveawayPrize,
    type GiveawaySummary,
} from "@playrates/shared";
import {
    announceGiveaway,
    redrawGiveaway,
    setGiveawayExcluded,
    setGiveawayNamed,
} from "../../../api";
import Button from "../../../components/ui/Button";
import ConfirmPopup from "../../../components/ui/ConfirmPopup";
import Field from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import Toggle from "../../../components/ui/Toggle";
import { cardClass } from "../../../components/ui/cardClass";
import { useNotify } from "../../../contexts/NotificationContext";
import {
    useAdminGiveaway,
    useAdminGiveawayChange,
} from "../../../hooks/queries/useGiveaway";
import { formatCount, formatWeekdayTime, plural } from "../../../lib/format";
import { ticketsOf } from "../../../lib/giveaway";

const PRIZE: Record<GiveawayPrize, string> = {
    draw: "Random draw",
    invites: "Most friends invited",
};

const HEADING = "font-display text-section text-content";

const Winner = ({
    winner,
    amount,
    onRedraw,
    onNamed,
}: {
    winner: AdminGiveawayWinner;
    amount: number;
    onRedraw: () => void;
    onNamed: (named: boolean) => void;
}) => {
    const waiting = Date.now() < Date.parse(winner.redrawFrom);
    return (
        <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <p className="text-name text-content">
                    {winner.username ?? "Left PlayRates"}
                </p>
                <p className="text-body-sm text-content-secondary">
                    {PRIZE[winner.prize]}, {pounds(amount)}
                    {winner.prize === "draw"
                        ? `, ${ticketsOf(winner.tickets)}`
                        : `, ${formatCount(winner.friends)} ${plural(winner.friends, "friend")}`}
                </p>
            </div>
            {winner.replacedAt ? (
                <p className="text-body-sm text-content-muted">
                    Replaced {formatWeekdayTime(winner.replacedAt)}
                </p>
            ) : (
                <div className="flex flex-wrap items-center gap-4">
                    <Toggle
                        checked={winner.named}
                        onChange={onNamed}
                        label="Name on the page"
                    />
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={waiting}
                        onClick={onRedraw}
                    >
                        {waiting
                            ? `Pick again from ${formatWeekdayTime(winner.redrawFrom)}`
                            : "Pick again"}
                    </Button>
                </div>
            )}
        </li>
    );
};

/** What only an admin does with a giveaway: say who can't win, tell
 *  everyone it's on, and see to the winners. */
const GiveawayPanel = ({
    event,
    giveaway,
}: {
    event: EventDetail;
    giveaway: GiveawaySummary;
}) => {
    const { data } = useAdminGiveaway(event.id);
    const notify = useNotify();
    const [username, setUsername] = useState("");
    const [asking, setAsking] = useState<"announce" | GiveawayPrize | null>(
        null
    );
    const failed = () => notify("That didn’t work", "error");
    const exclude = useAdminGiveawayChange(
        event.id,
        (input: { username: string; out: boolean }) =>
            setGiveawayExcluded(event.id, input.username, input.out)
    );
    const announce = useAdminGiveawayChange(event.id, () =>
        announceGiveaway(event.id)
    );
    const redraw = useAdminGiveawayChange(event.id, (prize: GiveawayPrize) =>
        redrawGiveaway(event.id, prize)
    );
    const named = useAdminGiveawayChange(
        event.id,
        (input: { prize: GiveawayPrize; named: boolean }) =>
            setGiveawayNamed(event.id, input.prize, input.named)
    );

    if (!data) return <TextSkeleton lines={4} />;
    const add = (e: FormEvent) => {
        e.preventDefault();
        exclude.mutate(
            { username: username.trim(), out: true },
            {
                onSuccess: () => setUsername(""),
                onError: () => notify("No one has that username", "error"),
            }
        );
    };
    const amount = (prize: GiveawayPrize) =>
        prize === "draw" ? giveaway.drawPrize : giveaway.invitePrize;
    const drawn = giveaway.drawnAt !== null;
    const live = event.publishedAt !== null && event.timing === "live";

    return (
        <>
            <section className={cardClass("flex flex-col gap-4")}>
                <dl className="flex flex-wrap gap-x-10 gap-y-3">
                    {[
                        ["In it", giveaway.entrants],
                        ["Tickets", giveaway.tickets],
                        ["Members", giveaway.members],
                    ].map(([label, n]) => (
                        <div key={label} className="flex flex-col-reverse">
                            <dt className="text-body-sm text-content-secondary">
                                {label}
                            </dt>
                            <dd className="font-display text-title text-content tabular-nums">
                                {formatCount(n as number)}
                            </dd>
                        </div>
                    ))}
                </dl>
                {data.announcedAt ? (
                    <p className="text-body-sm text-content-secondary">
                        Announced {formatWeekdayTime(data.announcedAt)}
                    </p>
                ) : event.timing === "past" ? null : (
                    <Button
                        disabled={!live}
                        onClick={() => setAsking("announce")}
                        className="w-full sm:w-auto sm:self-start"
                    >
                        {live ? "Tell everyone" : "Tell everyone once it’s on"}
                    </Button>
                )}
            </section>

            {data.winners.length > 0 && (
                <section className={cardClass("flex flex-col gap-1")}>
                    <h3 className={HEADING}>Winners</h3>
                    <ul className="divide-y divide-subtle">
                        {data.winners.map((winner) => (
                            <Winner
                                key={`${winner.prize}:${winner.drawnAt}`}
                                winner={winner}
                                amount={amount(winner.prize)}
                                onRedraw={() => setAsking(winner.prize)}
                                onNamed={(on) =>
                                    named.mutate(
                                        { prize: winner.prize, named: on },
                                        { onError: failed }
                                    )
                                }
                            />
                        ))}
                    </ul>
                </section>
            )}

            <section className={cardClass("flex flex-col gap-4")}>
                <h3 className={HEADING}>Can’t win</h3>
                {data.excluded.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                        {data.excluded.map((name) => (
                            <li
                                key={name}
                                className="flex items-center gap-1 rounded-sm border border-subtle bg-surface-sunken pl-3 text-body-sm text-content"
                            >
                                {name}
                                {drawn ? (
                                    <span className="w-3 py-2" />
                                ) : (
                                    <button
                                        type="button"
                                        aria-label={`Let ${name} win`}
                                        onClick={() =>
                                            exclude.mutate(
                                                { username: name, out: false },
                                                { onError: failed }
                                            )
                                        }
                                        className="grid size-10 cursor-pointer place-items-center text-content-muted hover:text-content"
                                    >
                                        <X size={14} aria-hidden />
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                {!drawn && (
                    <form
                        onSubmit={add}
                        className="flex flex-col gap-3 sm:max-w-md sm:flex-row sm:items-end"
                    >
                        <Field label="Username" className="flex-1">
                            {(a11y) => (
                                <Input
                                    {...a11y}
                                    value={username}
                                    onChange={(e) =>
                                        setUsername(e.target.value)
                                    }
                                    autoCapitalize="none"
                                    maxLength={60}
                                />
                            )}
                        </Field>
                        <Button
                            type="submit"
                            variant="secondary"
                            disabled={!username.trim() || exclude.isPending}
                        >
                            Add
                        </Button>
                    </form>
                )}
            </section>

            {asking === "announce" && (
                <ConfirmPopup
                    title="Tell everyone?"
                    body={`Every member gets a notification, and the ${formatCount(data.newsSubscribers)} who have news emails on get the email. It can’t be taken back.`}
                    confirmLabel="Tell everyone"
                    isPending={announce.isPending}
                    onClose={() => setAsking(null)}
                    onConfirm={() =>
                        announce.mutate(undefined, {
                            onSuccess: () => {
                                setAsking(null);
                                notify("Everyone’s been told", "success");
                            },
                            onError: failed,
                        })
                    }
                />
            )}
            {(asking === "draw" || asking === "invites") && (
                <ConfirmPopup
                    title="Pick someone else?"
                    body={`The ${pounds(amount(asking))} gift card goes to a new winner, who gets an email. The page changes straight away.`}
                    confirmLabel="Pick again"
                    tone="danger"
                    isPending={redraw.isPending}
                    onClose={() => setAsking(null)}
                    onConfirm={() =>
                        redraw.mutate(asking, {
                            onSuccess: () => setAsking(null),
                            onError: failed,
                        })
                    }
                />
            )}
        </>
    );
};

export default GiveawayPanel;
