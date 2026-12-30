import type { ReactNode } from "react";
import {
    EMAIL_LIMITS,
    type AdminOverview,
    type AdminStaying,
} from "@playrates/shared";
import {
    useAdminGlance,
    useAdminHealth,
    useAdminStaying,
} from "../../../hooks/queries/useAdmin";
import { formatCount, plural } from "../../../lib/format";
import { RANGE_LABELS, share } from "../lib/adminFormat";
import {
    announcementTile,
    databaseTile,
    emailTile,
    wrappedTile,
    type Tile,
} from "../lib/glance";
import { Change } from "./Change";
import InsightCard from "./InsightCard";

const backAfterWeek = (data: AdminStaying | undefined): Tile => {
    if (!data) return { value: "–" };
    const { back, of } = data.current.backWeek;
    return {
        value: share(back, of),
        note:
            of === 0
                ? "Too soon to tell"
                : `${formatCount(back)} of ${formatCount(of)} who joined`,
    };
};

const noteOf = ({ note, bad }: Tile): ReactNode =>
    bad ? <span className="text-danger">{note}</span> : note;

/** The best figure from each of the other views. What people did opens its
 *  detail here; the rest go to where they come from. */
const Glance = ({
    data,
    open,
}: {
    data: AdminOverview;
    open: (o: "logs" | "reviews" | "replies" | "staying") => void;
}) => {
    const { data: glance } = useAdminGlance();
    const { data: health } = useAdminHealth();
    const { data: staying } = useAdminStaying(data.range);
    const range = RANGE_LABELS[data.range];
    const did = [
        { key: "logs", label: "Games logged", figure: data.period.logs },
        {
            key: "reviews",
            label: "Reviews written",
            figure: data.period.reviews,
        },
        {
            key: "replies",
            label: "Replies",
            figure: data.period.messages,
        },
    ] as const;
    const back = backAfterWeek(staying);
    const wrapped = glance?.wrapped;
    const elsewhere: ({ label: string; to: string } & Tile)[] = [
        { label: "Database", to: "/admin/health", ...databaseTile(health) },
        {
            label: "Emails",
            to: "/admin/emails",
            ...emailTile(glance, EMAIL_LIMITS.cap),
        },
        {
            label: "Announcement",
            to: "/admin/announcements?view=sent",
            ...announcementTile(glance),
        },
        // Waiting to be published, it's at the top already.
        wrapped && (wrapped.published || !wrapped.open)
            ? {
                  label: `Wrapped ${wrapped.year}`,
                  to: "/admin/announcements?view=wrapped",
                  ...wrappedTile(wrapped),
              }
            : {
                  label: "Catalogue",
                  to: "/admin/games",
                  value: formatCount(data.totals.games),
                  note: plural(data.totals.games, "game"),
              },
    ];

    return (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {did.map((d) => (
                <InsightCard
                    key={d.key}
                    label={d.label}
                    value={formatCount(d.figure.current)}
                    note={<Change brief figure={d.figure} previous={range} />}
                    onOpen={() => open(d.key)}
                />
            ))}
            <InsightCard
                label="Back after a week"
                value={back.value}
                note={back.note}
                onOpen={() => open("staying")}
            />
            {elsewhere.map((tile) => (
                <InsightCard
                    key={tile.label}
                    label={tile.label}
                    value={tile.value}
                    note={noteOf(tile)}
                    to={tile.to}
                />
            ))}
        </div>
    );
};

export default Glance;
