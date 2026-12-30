import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import type {
    GiveawayBoardRow,
    GiveawayDetail,
    GiveawayStanding,
} from "@playrates/shared";
import ShareBar from "../../../components/events/ShareBar";
import { useAuth } from "../../../contexts/AuthContext";
import { cn } from "../../../lib/cn";
import { formatCount, plural } from "../../../lib/format";
import { profilePath } from "../../../lib/profilePaths";
import WinnerFace from "./WinnerFace";

const MEDALS = ["text-medal-gold", "text-medal-silver", "text-medal-bronze"];

const Face = ({
    row,
    big = false,
}: {
    row: GiveawayBoardRow;
    big?: boolean;
}) =>
    row.person ? (
        <WinnerFace
            person={row.person}
            variant={big ? "review" : "friendRow"}
        />
    ) : (
        <span
            className={cn(
                "grid shrink-0 place-items-center rounded-full bg-surface-sunken text-content-muted",
                big ? "size-16" : "size-10"
            )}
        >
            <Lock size={big ? 22 : 16} aria-hidden />
        </span>
    );

const Name = ({ row, you }: { row: GiveawayBoardRow; you: boolean }) => {
    if (you) return <>You</>;
    if (!row.person?.username) return <>Private profile</>;
    return (
        <Link to={profilePath(row.person.username)} className="hover:underline">
            {row.person.username}
        </Link>
    );
};

const friendsOf = (n: number) => `${formatCount(n)} ${plural(n, "friend")}`;

/** The first three stood apart, then the rest, and you under them if you're
 *  further down. */
const Board = ({
    giveaway,
    mine,
    topOnly = false,
}: {
    giveaway: GiveawayDetail;
    mine: GiveawayStanding | null;
    /** The first three and no more, once it's over. */
    topOnly?: boolean;
}) => {
    const { user } = useAuth();
    const rows = giveaway.board;
    // By the line on it that's yours: people level share a rank.
    const yours =
        user && mine?.place ? Math.min(mine.place - 1, rows.length) : -1;
    const top = rows[0]?.friends ?? 1;
    const below: GiveawayBoardRow | null =
        user && mine?.rank && yours === rows.length
            ? {
                  rank: mine.rank,
                  friends: mine.friends,
                  person: {
                      username: user.username,
                      avatarUrl: user.avatarUrl ?? null,
                      accent: user.accent,
                      open: true,
                  },
              }
            : null;
    const lines = below && !topOnly ? [...rows, below] : rows;
    const rest = topOnly ? [] : lines.slice(3);

    if (rows.length === 0) {
        return (
            <p className="text-body text-content-secondary">
                No one’s invited a friend yet.
            </p>
        );
    }
    return (
        <>
            <ol
                className={cn(
                    "grid gap-x-6 gap-y-5",
                    // One under another until there's room for their names.
                    topOnly ? "lg:grid-cols-3" : "xl:grid-cols-3"
                )}
            >
                {lines.slice(0, 3).map((row, i) => (
                    <li key={i} className="flex items-center gap-4">
                        <span
                            className={cn(
                                "cap-box w-7 shrink-0 text-center font-display text-[2.25rem] leading-none font-semibold tabular-nums lg:w-9 lg:text-[3rem]",
                                MEDALS[row.rank - 1]
                            )}
                        >
                            {row.rank}
                        </span>
                        <Face row={row} big />
                        <span className="min-w-0">
                            <span className="block truncate font-display text-name font-semibold text-content">
                                <Name row={row} you={i === yours} />
                            </span>
                            <span className="mt-0.5 block text-body-sm text-content-secondary tabular-nums">
                                {friendsOf(row.friends)}
                            </span>
                        </span>
                    </li>
                ))}
            </ol>
            {rest.length > 0 && (
                <ol
                    start={rest[0]!.rank}
                    className="mt-7 grid gap-x-12 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-(--rows)"
                    style={
                        {
                            "--rows": `repeat(${Math.ceil(rest.length / 2)}, auto)`,
                        } as React.CSSProperties
                    }
                >
                    {rest.map((row, i) => (
                        <li
                            key={i}
                            className={cn(
                                "flex min-h-14 items-center gap-3",
                                i + 3 === yours &&
                                    "-mx-3 rounded-md bg-brand-subtle px-3"
                            )}
                        >
                            <span className="w-7 shrink-0 text-center font-display text-name text-content-muted tabular-nums lg:w-9">
                                {row.rank}
                            </span>
                            <Face row={row} />
                            <span className="min-w-0 flex-1">
                                <span className="flex items-baseline justify-between gap-3">
                                    <span className="truncate text-name text-content">
                                        <Name row={row} you={i + 3 === yours} />
                                    </span>
                                    <span className="shrink-0 text-body-sm text-content-secondary tabular-nums">
                                        {friendsOf(row.friends)}
                                    </span>
                                </span>
                                <ShareBar
                                    value={row.friends / top}
                                    label={friendsOf(row.friends)}
                                    className="mt-1.5"
                                />
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </>
    );
};

export default Board;
