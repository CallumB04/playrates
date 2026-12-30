import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { igdbSized, levelFor } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import { badgeKey, noteSeen } from "../../../components/progress/seenLocally";
import { keepOnboarded } from "../../../components/onboarding/onboardedLocally";
import BrandPattern from "../../../components/ui/BrandPattern";
import Wordmark from "../../../components/ui/Wordmark";
import { queryKeys } from "../../../api";
import { useGame } from "../../../hooks/queries/useGames";
import { useMarkOnboarded } from "../../../hooks/queries/useProfiles";
import {
    useMarkSeen,
    useProgressQuery,
} from "../../../hooks/queries/useProgress";
import { askForBell, holdBell } from "../../../lib/bellAfterWelcome";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import { forgetJoinedFrom, joinedFrom } from "../../../lib/joinedFrom";
import { profilePath } from "../../../lib/profilePaths";
import { retryUntilSaved } from "../../../lib/retryUntilSaved";
import { readChoices, sendChoices } from "../../../lib/welcomeChoices";
import { TITLE_ID } from "../lib/stepContext";
import { useJourney } from "../lib/journeyContext";
import { CHOOSE_FAVOURITES, NEXT } from "../lib/pictures";
import { useProfileShelf } from "../lib/useWelcomeLook";

const PREVIEW_XP = 60;

/** A long username is one word: made smaller, down to a point, rather than
 *  broken across lines. */
const fitted = (name: string) =>
    `clamp(1.25rem, ${(100 / (name.length * 0.66)).toFixed(1)}cqw, 1em)`;

const order = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** Everything the steps kept, sent, and the welcome marked done. */
const useFinish = () => {
    const { user, preview } = useJourney();
    const client = useQueryClient();
    const { mutateAsync: markOnboarded } = useMarkOnboarded();
    const done = useRef(false);
    useEffect(() => {
        if (preview || done.current) return;
        done.current = true;
        sendChoices(user.id, () => {
            void client.invalidateQueries({ queryKey: ["profiles"] });
            // A first background earns XP too.
            void client.invalidateQueries({ queryKey: queryKeys.progress.me });
        });
        keepOnboarded(user.id, async () => {
            await markOnboarded();
            // Finishing leaves word in the bell, which is open next.
            void client.invalidateQueries({
                queryKey: queryKeys.notifications.all,
            });
        });
        askForBell();
    }, [preview, user.id, client, markOnboarded]);
};

/**
 * What the steps earned, said here once. Everything new is marked seen as
 * it shows, badges too, so nothing pops up over the first page they see.
 */
const useEarned = () => {
    const { user, preview } = useJourney();
    const { data } = useProgressQuery(!preview);
    const { mutateAsync: seen } = useMarkSeen();
    const send = useCallback(
        (input: Parameters<typeof seen>[0]) =>
            retryUntilSaved(`seen:${user.id}:${JSON.stringify(input)}`, () =>
                seen(input)
            ),
        [seen, user.id]
    );
    useEffect(() => {
        if (!data || preview) return;
        const { xp, badges } = data.unseen;
        noteSeen(user.id, {
            level: data.level.level,
            xp: xp.at(-1)?.id,
            badges: badges.map(badgeKey),
        });
        if (xp.length === 0 && badges.length === 0) return;
        send({
            xpEventId: xp.at(-1)?.id,
            badges: badges.map(({ badge, metal }) => ({ badge, metal })),
        });
    }, [data, preview, user.id, send]);
    return preview ? { xp: PREVIEW_XP, level: levelFor(PREVIEW_XP) } : data;
};

/** The way on: back to what they were looking at, or to their profile. */
const useWayOn = () => {
    const { user } = useJourney();
    // Read once: it's forgotten as they leave.
    const from = useRef(joinedFrom()).current;
    const gameId = Number(from?.match(/^\/game\/(\d+)/)?.[1]);
    const { data: game } = useGame(gameId || undefined);
    if (!from) {
        return { to: profilePath(user.username), label: "Go to my profile" };
    }
    return {
        to: from,
        label: game ? `Go to ${game.title}` : "Back to where you were",
    };
};

const FinishStep = () => {
    const { user, aim, preview, leave } = useJourney();
    const games = useProfileShelf();
    const earned = useEarned();
    const on = useWayOn();
    useFinish();

    // Read once: what's kept here goes as soon as it's saved.
    const [name] = useState(
        () =>
            readChoices(user.id).profile?.firstName ||
            user.firstName ||
            user.username
    );
    const middle = (games.length - 1) / 2;
    // Nowhere to go in a preview but back where it was opened from.
    const link = (to: string) =>
        preview
            ? {
                  to: "",
                  onClick: (event: React.MouseEvent) => {
                      event.preventDefault();
                      leave();
                  },
              }
            : {
                  to,
                  replace: true,
                  onClick: () => {
                      forgetJoinedFrom();
                      if (to === CHOOSE_FAVOURITES) holdBell();
                  },
              };

    return (
        <div className="wlc relative isolate flex h-dvh flex-col items-center overflow-x-hidden overflow-y-auto text-white">
            {/* Closer tones than the brand's own, behind words and covers. */}
            <div className="fixed inset-0 -z-10">
                <BrandPattern
                    lit="none"
                    cell={150}
                    className="brand-ground [--mark-deep:#6440e6]! [--mark-light:#7150f3]!"
                />
            </div>
            <div className="mt-8 ml-10 hidden shrink-0 self-start lg:block">
                <Wordmark onMedia className="h-7" />
            </div>
            <div className="flex w-full flex-1 shrink-0 flex-col items-center justify-center px-6 pt-[calc(--spacing(8)+env(safe-area-inset-top))] pb-8 lg:-mt-4 lg:pt-0">
                <div aria-hidden className="flex justify-center">
                    {games.length === 0 ? (
                        <svg
                            viewBox="0 0 244 286"
                            className="h-36 logo-draw-once [--logo-dot:var(--gold-500)] [--logo-ring:#fff] lg:h-[min(12rem,24dvh)]"
                        >
                            <use href="#logo-draw" />
                        </svg>
                    ) : (
                        games.map(({ game }, i) => (
                            <span
                                key={game.id}
                                className={cn(
                                    "w-[min(100px,14dvh)] lg:w-[min(150px,20dvh)]",
                                    i > 0 && "-ml-6"
                                )}
                                style={{
                                    transform: `rotate(${(i - middle) * 6}deg) translateY(${(i - middle) ** 2 * 7}px)`,
                                }}
                            >
                                <span
                                    className="wlc-deal block"
                                    style={order(i)}
                                >
                                    <GameCover
                                        coverUrl={game.coverUrl}
                                        title=""
                                        priority
                                        sizes="200px"
                                        className="aspect-3/4 w-full rounded-md shadow-[0_16px_40px_rgb(20_5_60/0.5)]"
                                    />
                                </span>
                            </span>
                        ))
                    )}
                </div>
                <h1
                    id={TITLE_ID}
                    tabIndex={-1}
                    className="wlc-rise @container mt-10 w-full max-w-[1100px] text-center font-display text-[2.25rem] leading-[1.05] font-semibold tracking-tight text-balance outline-none lg:mt-12 lg:text-[3.5rem]"
                    style={order(6)}
                >
                    Welcome to {/* A phone has no logo in its corner. */}
                    <span className="whitespace-nowrap lg:hidden">
                        <span className="relative top-[0.23em] inline-flex">
                            <Wordmark onMedia className="h-[1.1em]" />
                        </span>
                        ,
                    </span>
                    <span className="max-lg:hidden">PlayRates,</span>{" "}
                    <span
                        className="inline-block max-w-full wrap-anywhere"
                        style={{ fontSize: fitted(name) }}
                    >
                        {name}
                    </span>
                </h1>
                {/* Its height kept while it loads, so nothing moves. */}
                <div
                    className="wlc-rise mt-8 h-14 w-full max-w-[400px]"
                    style={order(7)}
                >
                    {earned && (
                        <>
                            <div className="flex items-baseline justify-between">
                                <span className="font-display text-section">
                                    Level {earned.level.level}
                                </span>
                                {earned.xp > 0 && (
                                    <span className="font-display text-name font-semibold text-(--gold-400)">
                                        +{formatCount(earned.xp)} XP
                                    </span>
                                )}
                            </div>
                            <div
                                role="progressbar"
                                aria-label={`Level ${earned.level.level} progress`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.round(
                                    earned.level.progress * 100
                                )}
                                className="mt-3 h-3 overflow-hidden rounded-full bg-black/25"
                            >
                                <div
                                    className="wlc-fill h-full rounded-full bg-(--gold-500) transition-[width] duration-700"
                                    style={{
                                        width: `${Math.max(3, earned.level.progress * 100)}%`,
                                    }}
                                />
                            </div>
                        </>
                    )}
                </div>
            </div>
            <div className="w-full max-w-[760px] shrink-0 px-4 pb-[max(--spacing(6),env(safe-area-inset-bottom))] lg:pb-12">
                <ul className="mx-auto grid max-w-[400px] gap-2.5 lg:max-w-none lg:grid-cols-3 lg:gap-5">
                    {NEXT[aim ?? "around"].map(({ title, to, art }, i) => (
                        <li
                            key={title}
                            className="wlc-rise"
                            style={order(11 + i)}
                        >
                            <Link
                                {...link(to)}
                                className="group relative isolate flex h-16 items-center overflow-hidden rounded-lg px-4 text-left ring-1 ring-white/25 transition-[transform,box-shadow] duration-500 ease-[var(--ease-glide)] ring-inset hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgb(20_5_60/0.4)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white active:scale-[0.98] active:duration-100 lg:h-38 lg:items-end lg:p-4 lg:ring-0"
                            >
                                {/* On a phone each is a row that reads as a button. */}
                                <img
                                    src={igdbSized(art, "720p")}
                                    alt=""
                                    className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-1000 ease-[var(--ease-glide)] group-hover:scale-[1.03]"
                                />
                                <span className="absolute inset-0 -z-10 bg-linear-to-r from-black/85 via-black/60 to-black/25 lg:bg-linear-to-t lg:from-black/90 lg:via-black/45 lg:to-transparent" />
                                <span className="flex w-full items-center gap-3 lg:items-end lg:gap-1">
                                    <span className="flex-1 text-body leading-snug font-semibold lg:text-name lg:whitespace-nowrap">
                                        {title}
                                    </span>
                                    <ChevronRight
                                        size={20}
                                        aria-hidden
                                        className="shrink-0 lg:hidden"
                                    />
                                    <ArrowRight
                                        size={17}
                                        strokeWidth={2.5}
                                        aria-hidden
                                        className="mb-0.5 shrink-0 transition-transform duration-500 ease-[var(--ease-glide)] group-hover:translate-x-0.5 max-lg:hidden"
                                    />
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <Link
                    {...link(on.to)}
                    className="wlc-rise mx-auto mt-5 flex min-h-14 w-full max-w-[400px] items-center justify-center rounded-sm bg-(--gold-500) px-5 text-center text-body font-semibold text-(--ink-950) shadow-solid transition-colors hover:bg-(--gold-400) focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white"
                    style={order(15)}
                >
                    <span className="line-clamp-2">{on.label}</span>
                </Link>
            </div>
        </div>
    );
};

export default FinishStep;
