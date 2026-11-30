import { lazy, Suspense, useEffect, useRef, useState } from "react";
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
import { badgeToastText } from "./rewardText";
import { xpJoin, xpToast } from "./XpToast";

// Each shows now and then, so none rides along with every page.
const LaunchReveal = lazy(() => import("./LaunchReveal"));
const LevelUpMoment = lazy(() => import("./LevelUpMoment"));
const ShareSheet = lazy(() => import("../share/ShareSheet"));

/**
 * Watches your progress for what's new and says so: XP and badges as
 * toasts in the corner, like anything else the site tells you, and a new
 * level in a small popup of its own, the one thing worth stopping for.
 * Each is marked seen as it's shown, so a refetch never shows it twice.
 */
const ProgressMoments = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    // The welcome page is the moment itself; the rest waits until after.
    const { pathname } = useLocation();
    const joining = pathname.startsWith("/join");
    /* Nothing over the welcome: on a phone the corner sits on its buttons.
       Its XP goes unsaid; a badge or a new level waits for it to close. */
    const welcoming = useWelcomeOpen();
    const notify = useNotify();
    const { data } = useProgress();
    const seen = useMarkSeen();
    const revealed = useMarkRevealed();
    const handled = useRef(new Set<string>());
    // Toasts held while a level-up is on screen: under its scrim they'd
    // run out unread.
    const held = useRef<(() => void)[]>([]);
    const queued = useRef(0);
    const [levels, setLevels] = useState<{ from: number; to: number }[]>([]);
    const [revealing, setRevealing] = useState(false);
    const sharing = useShareMoment();
    // A level waits its turn behind any popup already open: the welcome, a
    // finished Gaming 25's share, the sign-up form.
    const turn = useNoDialogOpen(levels.length > 0 && !revealing);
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
            seen.mutate({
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

        const gains = data.unseen.xp.filter(
            (g) => !handled.current.has(`xp:${g.id}`)
        );
        const badges = (welcoming ? [] : data.unseen.badges).filter(
            (b) => !handled.current.has(`badge:${b.badge}:${b.metal}`)
        );
        if (gains.length === 0 && badges.length === 0) return;
        gains.forEach((g) => handled.current.add(`xp:${g.id}`));
        badges.forEach((b) =>
            handled.current.add(`badge:${b.badge}:${b.metal}`)
        );

        const toasts: (() => void)[] = [];
        // A badge's own XP is said with the badge.
        const plain = gains.filter((g) => g.source !== "badge");
        if (plain.length > 0 && !welcoming) {
            toasts.push(() =>
                notify(
                    xpToast(plain, data.unseen.tokens),
                    "success",
                    "low",
                    undefined,
                    // Straight after the save that earned it, one line,
                    // not two toasts stacked over the page.
                    { join: xpJoin(plain, data.unseen.tokens) }
                )
            );
        }
        for (const b of badges) {
            const def = badgeDef(b.badge);
            if (def && user)
                toasts.push(() =>
                    notify(badgeToastText(def, b.metal), "success", undefined, {
                        label: "Share",
                        dwell: OFFER_DWELL_MS,
                        onClick: () =>
                            shareMoment(
                                badgeMoment(user.username, def, b.metal)
                            ),
                    })
                );
        }
        const before = levelFor(
            data.xp - gains.reduce((n, g) => n + g.xp, 0)
        ).level;
        if (before < data.level.level) {
            queued.current += 1;
            setLevels((l) => [...l, { from: before, to: data.level.level }]);
        }
        if (queued.current > 0) held.current.push(...toasts);
        else toasts.forEach((show) => show());

        seen.mutate({
            xpEventId: gains.at(-1)?.id,
            badges: badges.map(({ badge, metal }) => ({ badge, metal })),
        });
        // `seen` is a fresh object each render; only new data matters here.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, joining, welcoming]);

    if (!user || !data) return null;

    const finishReveal = () => {
        setRevealing(false);
        data.unseen.badges.forEach((b) =>
            handled.current.add(`badge:${b.badge}:${b.metal}`)
        );
        seen.mutate({
            badges: data.unseen.badges.map(({ badge, metal }) => ({
                badge,
                metal,
            })),
        });
        revealed.mutate();
    };

    const level = levels[0];
    const next = () => {
        queued.current -= 1;
        if (queued.current === 0) {
            held.current.forEach((show) => show());
            held.current = [];
        }
        setLevels((l) => l.slice(1));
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
            {!revealing && level !== undefined && turn && !welcoming && (
                <LevelUpMoment
                    level={level.to}
                    from={level.from}
                    onClose={next}
                    onShare={() => {
                        next();
                        shareMoment(levelMoment(user.username, level.to));
                    }}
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

export default ProgressMoments;
