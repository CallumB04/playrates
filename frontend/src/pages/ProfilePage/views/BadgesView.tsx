import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import {
    BADGE_CATEGORIES,
    BADGES,
    METALS,
    badgeDef,
    type BadgeCategory,
    type BadgeDef,
    type BadgeKey,
    type Metal,
} from "@playrates/shared";
import { memberMessage } from "../../../lib/errorMessage";
import Button from "../../../components/ui/Button";
import { cardClass } from "../../../components/ui/cardClass";
import { Skeleton } from "../../../components/ui/Skeleton";
import { ItemSheetFor } from "../../../components/shop/ItemSheet";
import BadgeMedal from "../../../components/progress/BadgeMedal";
import { bestOf } from "../../../components/progress/showcase";
import {
    badgeText,
    nextTier,
    rarityText,
} from "../../../components/progress/badgeText";
import { useNotify } from "../../../contexts/NotificationContext";
import {
    usePlayerBadges,
    useProgress,
    useSetStyle,
} from "../../../hooks/queries/useProgress";
import { formatCount } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import { useEditParam } from "../lib/useEditParam";

const CATEGORY_LABELS: Record<BadgeCategory, string> = {
    collection: "Collection",
    completion: "Completion",
    explorer: "Explorer",
    critic: "Critic",
    community: "Community",
    curation: "Curation",
    social: "Social",
    dedication: "Dedication",
    special: "Special",
};

const ALL = BADGES as readonly BadgeDef[];
/** Every tier of every badge, secret ones included: the most anyone can
 *  hold. */
const ALL_TIERS = ALL.reduce((n, b) => n + b.tiers.length, 0);

/* The medal colours follow the theme; a metallic sweep washes out on a
   light page at this size. */
const METAL_TEXT: Record<Metal, string> = {
    1: "text-medal-bronze",
    2: "text-medal-silver",
    3: "text-medal-gold",
    4: "text-brand-text",
};

const METAL_LABELS: Record<Metal, string> = {
    1: "Bronze",
    2: "Silver",
    3: "Gold",
    4: "Platinum",
};

interface BadgesViewProps {
    username: string;
    isOwner: boolean;
}

/** Every badge, by category. Visitors see what's held, and how many members
 *  share it; the owner also sees how far along each one is, and picks the
 *  ones pinned to their profile from the card at the top. */
const BadgesView = ({ username, isOwner }: BadgesViewProps) => {
    const { data, isLoading } = usePlayerBadges(username);
    const { data: progress } = useProgress();
    const notify = useNotify();
    const setStyle = useSetStyle();
    // The pins being chosen, in order; null while not choosing.
    const [picking, setPicking] = useState<string[] | null>(null);
    const [buyingSlot, setBuyingSlot] = useState(false);
    const best = useMemo(() => (data ? bestOf(data) : new Map()), [data]);
    const [asked, doneAsking] = useEditParam("showcase");
    // Opened by a link, once the badges it starts from are in.
    useEffect(() => {
        if (data && asked && isOwner) setPicking((p) => p ?? data.showcase);
    }, [data, asked, isOwner]);

    if (isLoading || !data) return <Skeleton className="h-96 rounded-lg" />;

    const showcase = picking ?? data.showcase;
    const slots = progress?.look.showcaseSlots ?? 0;
    const values = new Map(data.progress?.map((p) => [p.badge, p.value]));
    const byMetal = ([1, 2, 3, 4] as Metal[]).map(
        (metal) =>
            [metal, data.held.filter((h) => h.metal === metal).length] as const
    );

    const toggle = (key: string) =>
        setPicking((p) =>
            !p
                ? p
                : p.includes(key)
                  ? p.filter((k) => k !== key)
                  : p.length < slots
                    ? [...p, key]
                    : p
        );

    const save = () =>
        picking &&
        setStyle.mutate(
            { showcase: picking as BadgeKey[] },
            {
                onSuccess: () => {
                    setPicking(null);
                    doneAsking();
                },
                onError: (error) =>
                    notify(
                        memberMessage(error, "Couldn’t save your pins"),
                        "error"
                    ),
            }
        );

    return (
        <div className="flex flex-col gap-4 lg:gap-6">
            {isOwner && (
                <section
                    aria-label="Pinned badges"
                    className={cardClass(
                        cn(
                            "flex flex-wrap items-center gap-x-4 gap-y-5 sm:flex-nowrap sm:gap-x-10",
                            picking && "border-brand/50"
                        )
                    )}
                >
                    <div className="min-w-0 flex-1 sm:flex-none">
                        <h2 className="font-display text-heading text-content">
                            Pinned to my profile
                        </h2>
                        {picking && (
                            <p className="mt-1 text-label text-content-muted">
                                {`Tap badges below, in order. ${picking.length} of ${slots}.`}
                            </p>
                        )}
                    </div>
                    <ul className="order-1 flex w-full flex-wrap items-center gap-4 sm:order-none sm:w-auto sm:gap-3">
                        {Array.from({ length: slots }, (_, i) => {
                            const key = showcase[i];
                            const def = key ? badgeDef(key) : undefined;
                            const held = key ? best.get(key) : undefined;
                            return (
                                <li key={key ?? `empty-${i}`}>
                                    {def && held ? (
                                        <BadgeMedal
                                            badge={def}
                                            metal={held.metal}
                                            size="md"
                                        />
                                    ) : (
                                        <span className="block size-11 rounded-full border border-dashed border-strong" />
                                    )}
                                </li>
                            );
                        })}
                        {/* All taken with more to pin: another slot, here. */}
                        {picking &&
                            picking.length >= slots &&
                            best.size > slots && (
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => setBuyingSlot(true)}
                                        aria-label="Get another slot"
                                        title="Get another slot"
                                        className="grid size-11 cursor-pointer place-items-center rounded-full border border-dashed border-brand/60 text-brand-text hover:bg-brand-subtle focus-visible:outline-2 focus-visible:outline-brand"
                                    >
                                        <Plus size={18} aria-hidden />
                                    </button>
                                </li>
                            )}
                    </ul>
                    {buyingSlot && (
                        <ItemSheetFor
                            item="slot_showcase"
                            onClose={() => setBuyingSlot(false)}
                        />
                    )}
                    <div
                        className={cn(
                            "flex gap-2 sm:ml-auto",
                            picking && "max-sm:order-2 max-sm:w-full"
                        )}
                    >
                        {picking ? (
                            <>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => {
                                        setPicking(null);
                                        doneAsking();
                                    }}
                                    className="flex-1 max-sm:min-h-11 sm:flex-none"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    size="sm"
                                    onClick={save}
                                    disabled={setStyle.isPending}
                                    className="flex-1 max-sm:min-h-11 sm:flex-none"
                                >
                                    Save
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setPicking(data.showcase)}
                                className="max-sm:min-h-11"
                            >
                                <Pencil size={14} aria-hidden />
                                Edit
                            </Button>
                        )}
                    </div>
                </section>
            )}

            <section
                aria-label="Badges"
                className={cardClass("flex flex-col gap-6")}
            >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <p className="text-body text-content-secondary">
                        <span className="font-display text-figure text-content tabular-nums">
                            {data.held.length}
                        </span>{" "}
                        of {ALL_TIERS} badges
                    </p>
                    <dl className="flex flex-wrap gap-x-5 gap-y-1.5">
                        {byMetal.map(([metal, count]) => (
                            <div
                                key={metal}
                                className="flex items-center gap-1.5"
                            >
                                <span
                                    aria-hidden
                                    className={cn(
                                        "size-3 rounded-full bg-[var(--metal-mid)]",
                                        `metal-${METALS[metal - 1]}`
                                    )}
                                />
                                <dd className="font-mono text-body-sm font-semibold text-content tabular-nums">
                                    {count}
                                </dd>
                                <dt className="text-body-sm text-content-muted">
                                    {METAL_LABELS[metal]}
                                </dt>
                            </div>
                        ))}
                    </dl>
                </div>

                <div className="gap-10 md:columns-2">
                    {BADGE_CATEGORIES.map((category) => {
                        const badges = ALL.filter(
                            (b) =>
                                b.category === category &&
                                // A visitor sees what's held; a secret stays one.
                                (best.has(b.key) || (isOwner && !b.secret))
                        );
                        const secrets = isOwner
                            ? ALL.filter(
                                  (b) =>
                                      b.category === category &&
                                      b.secret &&
                                      !best.has(b.key)
                              ).length
                            : 0;
                        if (badges.length === 0 && secrets === 0) return null;
                        return (
                            <section
                                key={category}
                                className="mb-8 break-inside-avoid"
                            >
                                <h3 className="mb-1.5 font-display text-heading text-content">
                                    {CATEGORY_LABELS[category]}
                                </h3>
                                <ul>
                                    {badges.map((b) => (
                                        <BadgeRow
                                            key={b.key}
                                            badge={b}
                                            held={best.get(b.key) ?? null}
                                            value={values.get(b.key)}
                                            pick={
                                                picking
                                                    ? {
                                                          order:
                                                              picking.indexOf(
                                                                  b.key
                                                              ) + 1,
                                                          full:
                                                              picking.length >=
                                                              slots,
                                                          toggle: () =>
                                                              toggle(b.key),
                                                      }
                                                    : undefined
                                            }
                                        />
                                    ))}
                                    {secrets > 0 && (
                                        <li className="flex items-center gap-4 py-3">
                                            <BadgeMedal
                                                badge={{
                                                    ...ALL[0]!,
                                                    secret: true,
                                                }}
                                                metal={null}
                                                size="row"
                                                className="m-1"
                                            />
                                            <span className="text-body-sm text-content-muted">
                                                {secrets === 1
                                                    ? "A secret badge to find"
                                                    : `${secrets} secret badges to find`}
                                            </span>
                                        </li>
                                    )}
                                </ul>
                            </section>
                        );
                    })}
                </div>
            </section>
        </div>
    );
};

const BadgeRow = ({
    badge,
    held,
    value,
    pick,
}: {
    badge: BadgeDef;
    held: { metal: Metal; rarity: number } | null;
    value: number | undefined;
    /** While pins are being chosen: its place in the order, 0 for none. */
    pick?: { order: number; full: boolean; toggle: () => void };
}) => {
    const next = nextTier(badge, held?.metal ?? null);
    // Round the ring to the next metal's mark from nothing, so 10 of the
    // way to silver's 20 reads as half way.
    const progress =
        value !== undefined
            ? next
                ? Math.min(1, value / next.at)
                : 1
            : undefined;
    const choosable = !!pick && !!held && (pick.order > 0 || !pick.full);

    const body = (
        <>
            <span className="relative shrink-0">
                <BadgeMedal
                    badge={badge}
                    metal={held?.metal ?? null}
                    size="row"
                    progress={pick ? undefined : progress}
                    className="m-1"
                />
                {pick && pick.order > 0 && (
                    <span className="absolute -top-0.5 -left-0.5 grid size-5 place-items-center rounded-full bg-brand text-label-sm font-semibold text-content-on-solid shadow-solid">
                        {pick.order}
                    </span>
                )}
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                    <span
                        className={cn(
                            "truncate font-display text-name",
                            held ? "text-content" : "text-content-secondary"
                        )}
                    >
                        {badge.name}
                    </span>
                    {held && (
                        <span
                            className={cn(
                                "shrink-0 text-label font-semibold",
                                METAL_TEXT[held.metal]
                            )}
                        >
                            {METAL_LABELS[held.metal]}
                        </span>
                    )}
                </span>
                <span className="mt-0.5 line-clamp-2 text-body-sm font-normal text-content-secondary">
                    {next
                        ? badgeText(badge, next.metal)
                        : badgeText(badge, held!.metal)}
                </span>
                <span className="mt-0.5 block truncate font-mono text-label text-content-muted tabular-nums">
                    {[
                        next && value !== undefined
                            ? `${formatCount(Math.min(value, next.at))} / ${formatCount(next.at)}`
                            : null,
                        held ? rarityText(held.rarity) : null,
                    ]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
            </span>
        </>
    );

    if (!pick) return <li className="flex items-center gap-4 py-3">{body}</li>;
    return (
        <li>
            <button
                type="button"
                onClick={pick.toggle}
                disabled={!choosable}
                aria-pressed={pick.order > 0}
                className={cn(
                    "flex w-full cursor-pointer items-center gap-4 rounded-md px-1.5 py-2.5 text-left disabled:cursor-not-allowed",
                    "focus-visible:outline-2 focus-visible:outline-brand",
                    pick.order > 0
                        ? "bg-brand-subtle"
                        : choosable
                          ? "hover:bg-surface-hover"
                          : "opacity-45"
                )}
            >
                {body}
            </button>
        </li>
    );
};

export default BadgesView;
