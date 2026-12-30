import type { ReactNode } from "react";
import { Bell, Mail } from "lucide-react";
import {
    GIVEAWAY_REMINDER_EMAILS,
    GIVEAWAY_REMINDERS,
    giveawayReminderTitle,
    type AdminGiveaway,
    type EventDetail,
    type GiveawayStartedNotification,
    type GiveawaySummary,
} from "@playrates/shared";
import { giveawayBody } from "../../../components/notifications/GiveawayContents";
import { summaryOf } from "../../../components/notifications/notificationSummary";
import { cardClass } from "../../../components/ui/cardClass";
import { formatCount, formatWeekdayTime, plural } from "../../../lib/format";

const DAY_MS = 86_400_000;
const PART = "text-name text-content";

const Send = ({
    icon: Icon,
    title,
    who,
    children,
}: {
    icon: typeof Bell;
    title: string;
    who: string;
    children: ReactNode;
}) => (
    <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center gap-3">
            <Icon size={20} aria-hidden className="text-accent-text" />
            <h4 className={PART}>
                {title}
                <span className="block text-body-sm font-normal text-content-secondary">
                    {who}
                </span>
            </h4>
        </div>
        {children}
    </div>
);

/** Everything a giveaway sends and who gets it, to read before it goes:
 *  what the button sends now, then what follows by itself. */
const GiveawaySends = ({
    event,
    giveaway,
    data,
    children,
}: {
    event: EventDetail;
    giveaway: GiveawaySummary;
    data: AdminGiveaway;
    children: ReactNode;
}) => {
    const notification: GiveawayStartedNotification = {
        id: 0,
        kind: "giveaway_started",
        readAt: null,
        archivedAt: null,
        createdAt: event.startsAt,
        slug: event.slug,
        name: event.name,
        drawPrize: giveaway.drawPrize,
        invitePrize: giveaway.invitePrize,
    };
    const ends = event.endsAt ? Date.parse(event.endsAt) : null;
    const later =
        ends === null
            ? []
            : [
                  ...GIVEAWAY_REMINDERS.map((days) => ({
                      at: ends - days * DAY_MS,
                      what: giveawayReminderTitle(days),
                      how: GIVEAWAY_REMINDER_EMAILS.includes(days)
                          ? "Notification and email"
                          : "Notification",
                  })).filter(({ at }) => at > Date.now()),
                  {
                      at: ends,
                      what: "The winners are picked",
                      how: "Winners are emailed, everyone gets a notification",
                  },
              ];

    return (
        <section className={cardClass("flex flex-col gap-6")}>
            <h3 className="font-display text-section text-content">
                What goes out
            </h3>
            <div className="grid gap-6 lg:grid-cols-2">
                <Send
                    icon={Bell}
                    title="Notification"
                    who={`${formatCount(data.toNotify)} ${plural(data.toNotify, "member")}, everyone in the draw`}
                >
                    <div className="rounded-lg border border-subtle bg-surface-sunken p-4">
                        <p className={PART}>{summaryOf([notification])}</p>
                        <p className="mt-1 text-body-sm text-content-secondary">
                            {giveawayBody(notification)}
                        </p>
                    </div>
                </Send>
                <Send
                    icon={Mail}
                    title="Email"
                    who={`${formatCount(data.newsSubscribers)} ${plural(data.newsSubscribers, "member")} with news emails on`}
                >
                    {data.email && (
                        <div className="overflow-hidden rounded-lg border border-subtle bg-surface-sunken">
                            <p className="p-4 text-name text-content">
                                {data.email.subject}
                            </p>
                            {/* Sandboxed: a picture of the email, whose links
                                and scripts do nothing here. */}
                            <iframe
                                title="The email"
                                sandbox=""
                                srcDoc={data.email.html}
                                className="h-[28rem] w-full bg-white"
                            />
                        </div>
                    )}
                </Send>
            </div>
            {children}
            <div>
                <h4 className={PART}>Then by itself</h4>
                <ul className="mt-2 divide-y divide-subtle text-body-sm">
                    <li className="flex flex-col gap-x-6 py-3 sm:flex-row">
                        <span className="shrink-0 text-content sm:w-56">
                            When someone joins
                        </span>
                        <span className="text-content-secondary">
                            The same notification
                        </span>
                    </li>
                    {later.map(({ at, what, how }) => (
                        <li
                            key={at}
                            className="flex flex-col gap-x-6 py-3 sm:flex-row"
                        >
                            <span className="shrink-0 text-content sm:w-56">
                                {formatWeekdayTime(new Date(at).toISOString())}
                            </span>
                            <span className="text-content-secondary">
                                {what}. {how}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
};

export default GiveawaySends;
