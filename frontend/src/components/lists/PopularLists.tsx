import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import AsideCard from "../ui/AsideCard";
import CoverGrid from "../game/CoverGrid";
import { usePopularLists } from "../../hooks/queries/useLists";
import { formatCount, plural } from "../../lib/format";
import { listPath } from "../../lib/profilePaths";

const SHOWN = 5;

/** The most upvoted public lists, in the side column's own plain card, row
 *  for row like the community card above it. */
const PopularLists = () => {
    const { data } = usePopularLists(SHOWN);
    const lists = data?.data ?? [];
    if (lists.length === 0) return null;

    return (
        <AsideCard title="Popular lists" label="Popular lists" bodyClassName="">
            <ul>
                {lists.map((list) => (
                    <li key={list.id}>
                        <Link
                            to={listPath(list.owner.username, list.id)}
                            className="flex items-center gap-3 rounded-sm px-3 py-2 lift hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                        >
                            <CoverGrid
                                covers={list.covers}
                                className="w-10 shrink-0 rounded-xs"
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-display text-[15px] leading-snug font-semibold text-content">
                                    {list.name}
                                </span>
                                <span className="block truncate text-label text-content-muted">
                                    by {list.owner.username} ·{" "}
                                    {formatCount(list.gameCount)}{" "}
                                    {plural(list.gameCount, "game")}
                                </span>
                            </span>
                            <span
                                className="inline-flex shrink-0 items-center gap-1 font-mono text-label-sm text-content-muted"
                                aria-label={`${formatCount(list.voteCount)} loves`}
                            >
                                <Heart
                                    size={12}
                                    aria-hidden
                                    className="fill-love text-love"
                                />
                                {/* Held to one width, so the hearts line up. */}
                                <span className="min-w-[2ch] text-right tabular-nums">
                                    {formatCount(list.voteCount)}
                                </span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </AsideCard>
    );
};

export default PopularLists;
