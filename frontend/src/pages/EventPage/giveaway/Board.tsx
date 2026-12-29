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

/** Most friends invited: the first three stood apart, then the rest, and
 *  you under them if you're further down. */
const Board = ({
    giveaway,
    mine,
}: {
    giveaway: GiveawayDetail;
    mine: GiveawayStanding | null;
}) => {
    const { user } = useAuth();
    const rows = giveaway.board;
    const isYou = (row: GiveawayBoardRow) => !!user && mine?.rank === row.rank;
    const top = rows[0]?.friends ?? 1;
    const listed = rows.some(isYou);
    const below: GiveawayBoardRow | null =
        user && mine?.rank && !listed && !mine.excluded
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
    const rest = [...rows.slice(3), ...(below ? [below] : [])];

    return (
        <section aria-labelledby="giveaway-board">
            <h2
                id="giveaway-board"
                className="font-display text-section text-content lg:text-title"
            >
                Most friends invited
            </h2>
            {rows.length === 0 ? (
                <p className="mt-3 text-body text-content-secondary">
                    No one’s invited a friend yet.
                </p>
            ) : (
                <>
                    <ol className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-3">
                        {rows.slice(0, 3).map((row, i) => (
                            <li
                                key={row.rank}
                                className="flex items-center gap-4"
                            >
                                <span
                                    className={cn(
                                        "cap-box w-7 shrink-0 text-center font-display text-[2.25rem] leading-none font-semibold tabular-nums lg:w-9 lg:text-[3rem]",
                                        MEDALS[i]
                                    )}
                                >
                                    {row.rank}
                                </span>
                                <Face row={row} big />
                                <span className="min-w-0">
                                    <span className="block truncate font-display text-name font-semibold text-content">
                                        <Name row={row} you={isYou(row)} />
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
                            {rest.map((row) => (
                                <li
                                    key={row.rank}
                                    className={cn(
                                        "flex min-h-14 items-center gap-3",
                                        isYou(row) &&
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
                                                <Name
                                                    row={row}
                                                    you={isYou(row)}
                                                />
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
            )}
        </section>
    );
};

export default Board;
