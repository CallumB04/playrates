import type { CardThemeKey } from "@playrates/shared";
import { igdbSized } from "@playrates/shared";
import { useAuth } from "../../contexts/AuthContext";
import { useUserShelf } from "../../hooks/queries/useGameLogs";
import { usePlayerBadges } from "../../hooks/queries/useProgress";
import { cn } from "../../lib/cn";
import { formatCount, plural } from "../../lib/format";
import Wordmark from "../ui/Wordmark";

const WALL = 25;
/** Fewer is a few stray covers rather than a shelf, as on the real one. */
const WALL_MIN = 5;

interface PlayerCardMockProps {
    theme: CardThemeKey;
    username: string;
    avatarUrl: string | null;
    level: number;
    /** A thumbnail drops the words the picture is too small to read. The
     *  width comes from the caller. */
    size?: "thumb" | "full";
    className?: string;
}

/** Their covers, straight, each row starting further along. */
const Wall = () => {
    const { user } = useAuth();
    const { data } = useUserShelf(
        user?.username ?? "",
        undefined,
        { limit: 24 },
        !!user
    );
    const covers = (data?.data ?? []).flatMap((e) => e.game?.coverUrl ?? []);
    if (covers.length < WALL_MIN) return null;
    return (
        <span className="absolute inset-x-[-4%] top-[-7%] grid grid-cols-5 gap-[1.6cqw]">
            {Array.from({ length: WALL }, (_, i) => (
                <img
                    key={i}
                    src={igdbSized(
                        covers[(i + Math.floor(i / 5) * 2) % covers.length]!,
                        "cover_small"
                    )}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="aspect-3/4 w-full rounded-[0.6cqw] object-cover"
                />
            ))}
        </span>
    );
};

/** What the real one counts, from the badges' own figures. */
const Figures = ({ username }: { username: string }) => {
    const { data } = usePlayerBadges(username);
    const of = (badge: string) =>
        Math.round(data?.progress?.find((p) => p.badge === badge)?.value ?? 0);
    const [games, finished, reviews, hours] = [
        of("collector"),
        of("finisher"),
        of("critic"),
        of("marathoner"),
    ];
    return (
        <span className="absolute inset-x-[7.4%] top-[62%] grid grid-cols-4 rounded-[2cqw] border border-white/8 bg-(--ink-900)/60 px-[1cqw] py-[3.7cqw]">
            {(
                [
                    [games, plural(games, "game")],
                    [finished, "finished"],
                    [reviews, plural(reviews, "review")],
                    [hours, plural(hours, "hour")],
                ] as const
            ).map(([count, word]) => (
                <span key={word} className="flex flex-col items-center">
                    <span className="text-[5.9cqw] leading-none font-bold">
                        {formatCount(count)}
                    </span>
                    <span className="mt-[1.2cqw] text-[2.8cqw] leading-none text-white/60">
                        {word}
                    </span>
                </span>
            ))}
        </span>
    );
};

/**
 * The shared Player card drawn in the page, so a theme can be seen before
 * it's owned: the server only renders the themes you have. The same design,
 * sized by its own width; renderPlayerCard draws the real one.
 */
const PlayerCardMock = ({
    theme,
    username,
    avatarUrl,
    level,
    size = "full",
    className,
}: PlayerCardMockProps) => {
    const thumb = size === "thumb";
    return (
        // The width goes on a box of its own: what's inside is sized by it.
        <span aria-hidden className={cn("@container block", className)}>
            <span
                className={cn(
                    `card-theme-${theme}`,
                    "relative isolate flex aspect-[4/5] w-full flex-col items-center overflow-hidden rounded-[max(4px,3cqw)] bg-(--ink-900) text-white ring-1 ring-white/10",
                    thumb ? "pt-[14%]" : "pt-[8%]"
                )}
            >
                <span className="absolute inset-0 -z-10">
                    <Wall />
                    {/* renderPlayerCard's own shading. The theme's wash is
                        under the covers there, so none of it shows. */}
                    <span
                        className="absolute inset-0"
                        style={{
                            background:
                                "linear-gradient(rgb(12 11 15 / 0.74), rgb(12 11 15 / 0.84) 40%, rgb(12 11 15 / 0.94) 62%, rgb(12 11 15 / 0.97))",
                        }}
                    />
                </span>
                <span
                    className={cn(
                        "grid aspect-square place-items-center overflow-hidden rounded-full border-(--theme-accent) bg-(--ink-800) font-display font-bold",
                        thumb
                            ? "w-[46%] border-2 text-[24cqw]"
                            : "w-[28%] border-[max(1.5px,0.8cqw)] text-[13cqw]"
                    )}
                >
                    {avatarUrl ? (
                        <img
                            src={avatarUrl}
                            alt=""
                            className="size-full object-cover"
                        />
                    ) : (
                        username.slice(0, 1).toUpperCase()
                    )}
                </span>
                {thumb ? (
                    <span className="mt-[12%] h-[7%] w-[38%] rounded-[2px] bg-(--theme-level,var(--theme-accent))" />
                ) : (
                    <>
                        <span
                            className={cn(
                                "mt-[4%] max-w-[90%] truncate font-display leading-[1.15] font-semibold tracking-tight",
                                username.length > 14
                                    ? "text-[7.4cqw]"
                                    : "text-[9.6cqw]"
                            )}
                        >
                            {username}
                        </span>
                        <span className="mt-[2%] rounded-[1cqw] bg-(--theme-level,var(--theme-accent)) px-[1.6cqw] py-[1cqw] text-[3.2cqw] leading-none font-bold text-(--ink-950)">
                            Level {level}
                        </span>
                        <Figures username={username} />
                        <span className="absolute inset-x-[7.4%] bottom-[6%] flex items-center justify-between">
                            <Wordmark onMedia className="h-[4.4cqw]" />
                            <span className="max-w-[60%] truncate text-[2.6cqw] text-white/55">
                                playrates.app/user/{username}
                            </span>
                        </span>
                    </>
                )}
            </span>
        </span>
    );
};

export default PlayerCardMock;
