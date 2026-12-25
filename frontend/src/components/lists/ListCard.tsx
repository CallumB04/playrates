import Tag from "../ui/Tag";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import type { GameListSummary } from "@playrates/shared";
import GameCover from "../game/GameCover";
import CoverGrid from "../game/CoverGrid";
import { accentHue, avatarGradient } from "../../lib/profileAccent";
import { formatCount, plural } from "../../lib/format";
import { LIST_KIND_ICONS, listSummary } from "../../lib/listKinds";
import { listPath } from "../../lib/profilePaths";
import { cn } from "../../lib/cn";
import { PRIVACY_OPTIONS } from "../../pages/ProfilePage/components/privacyOptions";

interface ListCardProps {
    list: GameListSummary;
    /** Whose it is, where the page doesn't already say. */
    showOwner?: boolean;
    /** For a narrow column: a smaller picture and no description. */
    compact?: boolean;
    /** Who can see it, for its owner: the public ones said too. */
    showVisibility?: boolean;
}

/** One list: its picture, its name, a line of what it is, and its counts. */
const ListCard = ({
    list,
    showOwner = false,
    compact = false,
    showVisibility = false,
}: ListCardProps) => {
    const privacy = PRIVACY_OPTIONS.find((o) => o.value === list.visibility);
    const KindIcon = LIST_KIND_ICONS[list.kind];
    if (!compact) {
        return (
            <Link
                to={listPath(list.owner.username, list.id)}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-subtle bg-surface-raised shadow-plate lift hover:-translate-y-px hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
                <span
                    aria-hidden
                    // As tall as four covers however many it has, so an
                    // empty list lines up with the one beside it.
                    className="grid aspect-3/1 grid-cols-4 gap-px bg-surface-sunken"
                >
                    {list.covers.slice(0, 4).map((cover, i) => (
                        <GameCover
                            key={i}
                            coverUrl={cover.coverUrl}
                            title={cover.title}
                            className="aspect-3/4"
                        />
                    ))}
                </span>
                <span className="flex flex-1 flex-col gap-1.5 p-4">
                    <span className="line-clamp-2 font-display text-[19px] leading-snug font-semibold text-content group-hover:text-brand-text">
                        {list.name}
                    </span>
                    {list.description && (
                        <span className="line-clamp-2 text-body-sm text-content-secondary">
                            {list.description}
                        </span>
                    )}
                    <span className="mt-auto flex items-center gap-3 pt-1.5 text-body-sm text-content-muted tabular-nums">
                        <span className="flex min-w-0 items-center gap-2">
                            <KindIcon
                                size={15}
                                aria-hidden
                                className="shrink-0 text-content-secondary"
                            />
                            <span className="truncate">
                                {listSummary(list)}
                                {showOwner && ` by ${list.owner.username}`}
                            </span>
                        </span>
                        {showVisibility && privacy && (
                            <span className="inline-flex shrink-0 items-center gap-1.5">
                                <privacy.icon size={13} aria-hidden />
                                <span className="sr-only">
                                    Who can see it:{" "}
                                </span>
                                {privacy.label}
                            </span>
                        )}
                        <span className="ml-auto inline-flex shrink-0 items-center gap-1.5">
                            <Heart
                                size={14}
                                aria-hidden
                                className="fill-love text-love"
                            />
                            {formatCount(list.voteCount)}
                            <span className="sr-only">
                                {plural(list.voteCount, " love")}
                            </span>
                        </span>
                    </span>
                </span>
            </Link>
        );
    }

    return (
        <Link
            to={listPath(list.owner.username, list.id)}
            className={cn(
                "group relative flex gap-3 overflow-hidden rounded-lg border border-subtle bg-surface-raised p-2.5 lift hover:-translate-y-px hover:border-strong",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                list.colour && "pl-3.5"
            )}
        >
            {list.colour && (
                // Its colour, down the edge it's filed by.
                <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 w-1"
                    style={{
                        backgroundImage: avatarGradient(accentHue(list.colour)),
                    }}
                />
            )}
            <CoverGrid covers={list.covers} className="w-14 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col py-0.5">
                <p className="line-clamp-2 text-body-sm font-medium text-content group-hover:text-brand-text">
                    {list.name}
                </p>
                {showOwner && (
                    <p className="mt-0.5 truncate text-label-sm text-content-muted">
                        by {list.owner.username}
                    </p>
                )}
                <p className="mt-auto flex items-center gap-3 pt-2 text-label-sm text-content-muted tabular-nums">
                    <span className="truncate">{listSummary(list)}</span>
                    {showVisibility && privacy && (
                        <Tag tone="muted" className="gap-1">
                            <privacy.icon size={11} aria-hidden />
                            <span className="sr-only">Who can see it: </span>
                            {privacy.label}
                        </Tag>
                    )}
                    <span className="ml-auto inline-flex items-center gap-1">
                        <Heart
                            size={12}
                            aria-hidden
                            className="fill-love text-love"
                        />
                        {formatCount(list.voteCount)}
                        <span className="sr-only">
                            {plural(list.voteCount, " love")}
                        </span>
                    </span>
                </p>
            </div>
        </Link>
    );
};

export default ListCard;
