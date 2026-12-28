import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
    onboardingRoute,
    type MyProfile,
    type Onboarding,
    type OnboardingAim,
    type OnboardingList,
    type OnboardingStep,
    type UpdateOnboardingInput,
    type WelcomeEvent,
} from "@playrates/shared";
import type { ImportSource } from "../../../components/import/importSources";
import { fetchOnboarding } from "../../../api/endpoints/onboarding";
import { recordWelcome } from "../../../lib/welcomeSteps";
import type { Journey, PickedGame } from "./journeyContext";
import { isFurther, resumeAt, stepAfter, stepBefore } from "./route";
import {
    keepJourney,
    knownHere,
    sendUnsaved,
    withUnsaved,
} from "./savedJourney";

const NEW: Onboarding = { aim: null, step: "question", genres: [] };

/** Which step the address is on, and how many this visit has gone through
 *  to reach it: kept with the browser's own history, so its Back button and
 *  a phone's swipe go back a step. */
interface Place {
    step?: OnboardingStep;
    depth?: number;
    importing?: ImportSource;
}

const onAPhone = () =>
    window.matchMedia?.("(pointer: coarse) and (max-width: 767px)").matches;

/**
 * The welcome's place and answers. Null until it's known where they left
 * off; if that can't be found out it starts from what this device knows,
 * as the welcome now stands between them and the site.
 */
export const useJourneyState = ({
    user,
    preview,
    leave,
}: {
    user: MyProfile;
    /** The route an admin asked to walk, or "" for the whole thing. */
    preview: OnboardingAim | "" | null;
    leave: () => void;
}): Journey | null => {
    const pretending = preview !== null;
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { state, search } = useLocation();
    const place = (state ?? {}) as Place;

    const { data, isError } = useQuery({
        queryKey: ["onboarding"],
        queryFn: fetchOnboarding,
        enabled: !pretending,
        staleTime: Infinity,
        retry: 2,
        meta: { quiet: true },
    });

    const [changed, setChanged] = useState<Partial<Onboarding>>(
        preview ? { aim: preview, step: onboardingRoute(preview)[1] } : {}
    );
    const [pretend, setPretendAll] = useState<
        Record<OnboardingList, PickedGame[]>
    >({ played: [], backlog: [], wishlist: [] });

    const ready = pretending || !!data || isError;
    const saved = useMemo(
        () => ({
            ...(pretending
                ? NEW
                : withUnsaved(user.id, data ?? knownHere(user.id))),
            ...changed,
        }),
        [pretending, user.id, data, changed]
    );
    const { aim, genres } = saved;
    const route = onboardingRoute(aim);
    const step =
        place.step && route.includes(place.step) ? place.step : resumeAt(saved);
    const depth = place.depth ?? 0;

    useEffect(() => {
        if (!pretending) sendUnsaved(user.id);
    }, [pretending, user.id]);

    const keep = useCallback(
        (change: Omit<UpdateOnboardingInput, "device">) => {
            setChanged((was) => ({ ...was, ...change }));
            if (!pretending) {
                // For when they step out to read the terms and come back.
                queryClient.setQueryData<Onboarding>(
                    ["onboarding"],
                    (was) => was && { ...was, ...change }
                );
                keepJourney(user.id, {
                    ...change,
                    device: onAPhone() ? "phone" : "computer",
                });
            }
        },
        [queryClient, pretending, user.id]
    );

    const note = useCallback(
        (event: WelcomeEvent) => {
            if (!pretending) recordWelcome(event);
        },
        [pretending]
    );
    const guard = useRef<(() => void) | null>(null);
    const opened = useRef<OnboardingStep | null>(null);
    useEffect(() => {
        if (!ready || opened.current === step) return;
        opened.current = step;
        note({ step, action: "open" });
    }, [ready, step, note]);

    if (!ready) return null;

    const go = (to: OnboardingStep) =>
        navigate(
            { pathname: "/welcome", search },
            { state: { step: to, depth: depth + 1 } satisfies Place }
        );

    return {
        user,
        preview: pretending,
        aim,
        genres,
        step,
        answer: (chosen) => {
            const to = stepAfter("question", chosen);
            note({ step, action: "next" });
            // The same answer again leaves them as far on as they were.
            keep(chosen === aim ? { aim } : { aim: chosen, step: to });
            go(to);
        },
        setGenres: (chosen) => keep({ genres: chosen }),
        next: (by = "next") => {
            if (!aim) return;
            const to = stepAfter(step, aim);
            note({ step, action: by });
            if (isFurther(to, saved.step, aim)) keep({ step: to });
            /* A step with nothing to ask leaves no trace, or Back would land
               on it and be sent straight on again. */
            if (by === "pass") {
                navigate(
                    { pathname: "/welcome", search },
                    { replace: true, state: { step: to, depth } }
                );
            } else go(to);
        },
        back: () => {
            if (!aim) return;
            note({ step, action: "back" });
            if (depth > 0) navigate(-1);
            else
                navigate(
                    { pathname: "/welcome", search },
                    { replace: true, state: { step: stepBefore(step, aim) } }
                );
        },
        importing: place.importing ?? null,
        openImport: (importing) => {
            note({ step: "import", action: "open", detail: importing });
            navigate(
                { pathname: "/welcome", search },
                { state: { step, depth: depth + 1, importing } }
            );
        },
        closeImport: () => {
            note({ step: "import", action: "stop", detail: place.importing });
            // A reload can leave it first in the tab, with nothing behind.
            if (depth > 0) navigate(-1);
            else
                navigate(
                    { pathname: "/welcome", search },
                    { replace: true, state: { step, depth } }
                );
        },
        finishImport: () => {
            if (!aim) return;
            const to = stepAfter(step, aim);
            note({ step: "import", action: "next", detail: place.importing });
            if (isFurther(to, saved.step, aim)) keep({ step: to });
            navigate(
                { pathname: "/welcome", search },
                { replace: true, state: { step: to, depth } }
            );
        },
        guard,
        leave,
        note,
        pretend,
        setPretend: (list, change) =>
            setPretendAll((was) => ({ ...was, [list]: change(was[list]) })),
    };
};
