import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { BadgeUnlock } from "@playrates/shared";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { badgeDef, levelFor } from "@playrates/shared";
import { playerCardUrl } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import {
    useMarkRevealed,
    useMarkSeen,
    useProgress,
} from "../../hooks/queries/useProgress";
import { FOUNDING_BADGE } from "../../lib/foundingBadge";
import { useWelcomeOpen } from "../../lib/welcomeOpen";
import { profilePath } from "../../lib/profilePaths";
import { useNotify } from "../../contexts/NotificationContext";
import { OFFER_DWELL_MS } from "../../contexts/notificationQueue";
import { useNoDialogOpen } from "../../hooks/useNoDialogOpen";
import {
    closeShareMoment,
    shareMoment,
    useShareMoment,
} from "../../lib/shareMoment";
import { badgeMoment, levelMoment, shareUrl } from "../share/shareText";
import { badgeToastText, badgesToastText, levelToastText } from "./rewardText";
import { xpJoin, xpToast } from "./XpToast";
import { badgeKey, noteSeen, readSeen } from "./seenLocally";
import { retryUntilSaved } from "../../lib/retryUntilSaved";
import { useQuietCelebrations } from "../../lib/celebrations";
import { useAtAPause } from "../../hooks/useAtAPause";
import { owesWelcome } from "../onboarding/owesWelcome";
import { isOnboardedLocally } from "../onboarding/onboardedLocally";

// Each shows now and then, so none rides along with every page.
const LaunchReveal = lazy(() => import("./LaunchReveal"));
/** How long after a level's popup the next level is a toast instead. */
const SECOND_POPUP_GAP_MS = 2 * 60_000;

const LevelUpMoment = lazy(() => import("./LevelUpMoment"));
const ShareSheet = lazy(() => import("../share/ShareSheet"));

/**
 * Watches your progress for what's new and says so: XP and badges as
 * one toast in the corner, like anything else the site tells you, and a new
 * level in a small popup of its own, the one thing worth stopping for,
 * once there's a pause. Each is marked seen as it's shown, here at once and
 * on the server until it saves, so nothing is ever shown twice.
 */
const ProgressMoments = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    // The welcome page is the moment itself; the rest waits until after.
    const { pathname } = useLocation();
    const joining = pathname.startsWith("/join");
    /* Nothing over the welcome: on a phone the corner sits on its buttons.
       Its XP goes unsaid; a badge or a new level waits for it to close. */
    /* Owed counts too: progress can land a beat before the welcome has
       loaded, and a badge said then sat over its first step. */
    const welcoming =
        useWelcomeOpen() ||
        (!!user && owesWelcome(user, false) && !isOnboardedLocally(user.id));
    const notify = useNotify();
    const { data } = useProgress();
    const seen = useMarkSeen();
    const revealed = useMarkRevealed();
    const quietChosen = useQuietCelebrations();
    /* Once one level has had its popup, the next for a little while is a
       toast: an import pays out in rounds, and stopping someone again for
       each is a popup too many. */
    const closedAt = useRef(0);
    const quiet =
        quietChosen || Date.now() - closedAt.current < SECOND_POPUP_GAP_MS;
    const handled = useRef(new Set<string>());
    // Levels gained together, or while waiting, are one moment: "3 to 5".
    /* The highest level a popup has been shown for, this visit: kept the
       moment it shows, not on closing, so XP still landing (a 400-game
       import pays in several rounds) can't bring the same level back up
       four times. */
    const celebrated = useRef(0);
    const [level, setLevel] = useState<{ from: number; to: number } | null>(
        null
    );
    const [revealing, setRevealing] = useState(false);
    const sharing = useShareMoment();
    // A level waits for a pause, then its turn behind any popup already
    // open: the welcome, a finished Gaming 25's share, the sign-up form.
    const paused = useAtAPause(level !== null && !revealing && !welcoming);
    const turn = useNoDialogOpen(paused);
    /* Held open once it's up: it waits for a pause in clicking to appear,
       and the press on "Nice" was itself a click, so it hid before the
       press landed and came back at the next pause, again and again. */
    const ready = !revealing && level !== null && turn && !welcoming;
    const [held, setHeld] = useState(false);
    useEffect(() => {
        if (ready) setHeld(true);
    }, [ready]);
    const up = level !== null && !revealing && !welcoming && (ready || held);
    // Celebrated as it shows: closing it, or not, can't bring it back.
    const shownLevel = up ? level!.to : null;
    useEffect(() => {
        if (shownLevel === null || !user) return;
        celebrated.current = Math.max(celebrated.current, shownLevel);
        noteSeen(user.id, { level: shownLevel });
    }, [shownLevel, user]);

    /* Kept here first, so a refused save can't replay the moment, then
       sent until it lands. */
    const markSeen = (input: {
        xpEventId?: number;
        badges: { badge: string; metal: number }[];
    }) => {
        if (!user) return;
        noteSeen(user.id, {
            xp: input.xpEventId,
            badges: input.badges.map(badgeKey),
        });
        retryUntilSaved(`seen:${user.id}:${JSON.stringify(input)}`, () =>
            seen.mutateAsync(input)
        );
    };
    const queryClient = useQueryClient();

    /* The avatar's level comes with the profile, fetched at sign-in, and a
       level-up only moves progress. When the two part, the profile is
       read again, so the chip changes without a reload. */
    const profileLevel = user?.level;
    const progressLevel = data?.level.level;
    useEffect(() => {
        if (
            profileLevel !== undefined &&
            progressLevel !== undefined &&
            profileLevel !== progressLevel
        ) {
            void queryClient.invalidateQueries({ queryKey: ["profiles"] });
        }
    }, [profileLevel, progressLevel, queryClient]);

    useEffect(() => {
        if (!data) return;
        if (joining) {
            // Kept quiet: it lands on the profile without a word.
            const founding = data.unseen.badges.filter(
                (b) =>
                    b.badge === FOUNDING_BADGE &&
                    !handled.current.has(`badge:${b.badge}:${b.metal}`)
            );
            if (founding.length === 0) return;
            founding.forEach((b) =>
                handled.current.add(`badge:${b.badge}:${b.metal}`)
            );
            markSeen({
                badges: founding.map(({ badge, metal }) => ({ badge, metal })),
            });
            return;
        }
        if (data.reveal) {
            if (!handled.current.has("reveal")) {
                handled.current.add("reveal");
                setRevealing(true);
            }
            return;
        }

        const here = user ? readSeen(user.id) : readSeen("");
        const saidHere = (b: BadgeUnlock) => here.badges.includes(badgeKey(b));

        /* Said on this device, but the save didn't land: sent again, once
           per visit, without a word. */
        const stale = {
            xp: data.unseen.xp.filter((g) => g.id <= here.xp),
            badges: data.unseen.badges.filter(saidHere),
        };
        if (
            (stale.xp.length > 0 || stale.badges.length > 0) &&
            !handled.current.has("stale")
        ) {
            handled.current.add("stale");
            markSeen({
                xpEventId: stale.xp.at(-1)?.id,
                badges: stale.badges.map(({ badge, metal }) => ({
                    badge,
                    metal,
                })),
            });
        }

        const gains = data.unseen.xp.filter(
            (g) => !handled.current.has(`xp:${g.id}`) && g.id > here.xp
        );
        const badges = (welcoming ? [] : data.unseen.badges).filter(
            (b) =>
                !handled.current.has(`badge:${b.badge}:${b.metal}`) &&
                !saidHere(b)
        );
        if (gains.length === 0 && badges.length === 0) return;
        gains.forEach((g) => handled.current.add(`xp:${g.id}`));
        badges.forEach((b) =>
            handled.current.add(`badge:${b.badge}:${b.metal}`)
        );

        /* One action, one toast: its XP, tokens and badges in one line,
           and that line said after the save's own toast where it can be. */
        // A badge's own XP is said with the badge.
        const plain = welcoming
            ? []
            : gains.filter((g) => g.source !== "badge");
        const tokens = data.unseen.tokens;
        const earned = badges.flatMap((b) => {
            const def = badgeDef(b.badge);
            return def ? [{ def, metal: b.metal }] : [];
        });
        if (earned.length > 0 && user) {
            const first = earned[0];
            const line = (
                <>
                    {earned.length === 1
                        ? badgeToastText(first.def, first.metal)
                        : badgesToastText(earned.map((e) => e.def))}
                    {plain.length > 0 && (
                        <>
                            <span aria-hidden> · </span>
                            {xpJoin(plain, tokens)}
                        </>
                    )}
                </>
            );
            notify(
                line,
                "success",
                undefined,
                {
                    label: "Share",
                    dwell: OFFER_DWELL_MS,
                    onClick: () =>
                        shareMoment(
                            badgeMoment(user.username, first.def, first.metal)
                        ),
                },
                { join: line }
            );
        } else if (plain.length > 0 && !quiet) {
            notify(
                xpToast(plain, tokens),
                "success",
                "low",
                undefined,
                // Straight after the save that earned it, one line, not two
                // toasts stacked over the page.
                { join: xpJoin(plain, tokens) }
            );
        }

        const before = Math.max(
            levelFor(data.xp - gains.reduce((n, g) => n + g.xp, 0)).level,
            here.level,
            celebrated.current
        );
        const to = data.level.level;
        // The welcome's own finish says the level it left them on.
        if (before < to && !welcoming) {
            setLevel((l) =>
                l
                    ? { from: Math.min(l.from, before), to: Math.max(l.to, to) }
                    : { from: before, to }
            );
        }

        markSeen({
            xpEventId: gains.at(-1)?.id,
            badges: badges.map(({ badge, metal }) => ({ badge, metal })),
        });
        // `markSeen` is a fresh function each render; only new data matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, joining, welcoming]);

    if (!user || !data) return null;

    const finishReveal = () => {
        setRevealing(false);
        data.unseen.badges.forEach((b) =>
            handled.current.add(`badge:${b.badge}:${b.metal}`)
        );
        markSeen({
            badges: data.unseen.badges.map(({ badge, metal }) => ({
                badge,
                metal,
            })),
        });
        revealed.mutate();
    };

    const showing = up;
    const done = () => {
        if (level) noteSeen(user.id, { level: level.to });
        if (!quiet) closedAt.current = Date.now();
        setHeld(false);
        setLevel(null);
    };

    return (
        <Suspense fallback={null}>
            {revealing && (
                <LaunchReveal
                    progress={data}
                    onDone={finishReveal}
                    onShowcase={() => {
                        finishReveal();
                        navigate(profilePath(user.username, "badges"));
                    }}
                />
            )}
            {showing && !quiet && (
                <LevelUpMoment
                    level={level.to}
                    from={level.from}
                    onClose={done}
                    onShare={() => {
                        done();
                        shareMoment(levelMoment(user.username, level.to));
                    }}
                />
            )}
            {showing && quiet && (
                <QuietLevel
                    from={level.from}
                    to={level.to}
                    onShown={done}
                    onShare={() =>
                        shareMoment(levelMoment(user.username, level.to))
                    }
                />
            )}
            {sharing && (
                <ShareSheet
                    title={sharing.title}
                    url={shareUrl(
                        window.location.origin,
                        sharing.path,
                        user.username
                    )}
                    text={sharing.text}
                    imageUrl={
                        sharing.image ?? playerCardUrl(user.username, data.xp)
                    }
                    fileName={`${user.username}-playrates.png`}
                    noImage="Only public profiles get a picture."
                    onClose={closeShareMoment}
                />
            )}
        </Suspense>
    );
};

/** Quieter, a new level is a toast like any other news. */
const QuietLevel = ({
    from,
    to,
    onShown,
    onShare,
}: {
    from: number;
    to: number;
    onShown: () => void;
    onShare: () => void;
}) => {
    const notify = useNotify();
    const said = useRef(false);
    useEffect(() => {
        if (said.current) return;
        said.current = true;
        notify(levelToastText(from, to), "success", undefined, {
            label: "Share",
            dwell: OFFER_DWELL_MS,
            onClick: onShare,
        });
        onShown();
    }, [from, to, notify, onShown, onShare]);
    return null;
};

export default ProgressMoments;
