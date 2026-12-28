import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import type {
    MyProfile,
    OnboardingAim,
    OnboardingStep,
} from "@playrates/shared";
import { useNotificationState } from "../../contexts/NotificationContext";
import { setWelcomeOpen } from "../../lib/welcomeOpen";
import Frame from "./components/Frame";
import { DirectionContext, TITLE_ID } from "./lib/stepContext";
import { JourneyContext, type Journey } from "./lib/journeyContext";
import { progressAt } from "./lib/route";
import { useJourneyState } from "./lib/useJourneyState";
import FinishStep from "./steps/FinishStep";
import GenresStep from "./steps/GenresStep";
import LookStep from "./steps/LookStep";
import PickStep from "./steps/PickStep";
import QuestionStep from "./steps/QuestionStep";
import RateStep from "./steps/RateStep";
import SpinStep from "./steps/SpinStep";
import VisibilityStep from "./steps/VisibilityStep";
import "./welcome.css";

const STEPS: Record<OnboardingStep, ReactNode> = {
    question: <QuestionStep />,
    played: <PickStep key="played" list="played" />,
    played_rate: <RateStep />,
    backlog: <PickStep key="backlog" list="backlog" />,
    spin: <SpinStep />,
    genres: <GenresStep />,
    wishlist: <PickStep key="wishlist" list="wishlist" />,
    look: <LookStep />,
    visibility: <VisibilityStep />,
    finish: <FinishStep />,
};

/** The arrival runs its course in this, then the splash is taken away. */
const ARRIVAL_MS = 2500;
const ARRIVED = "pr_welcome_arrived";

const claimArrival = (): boolean => {
    try {
        if (localStorage.getItem(ARRIVED)) return false;
        localStorage.setItem(ARRIVED, "1");
        return true;
    } catch {
        return true;
    }
};

/** Once: for someone new, on the question. Always in a preview, which is
 *  there to be looked at. */
const useArrival = (journey: Journey): boolean => {
    const { step, aim, preview } = journey;
    const [arriving, setArriving] = useState(
        () => step === "question" && !aim && (preview || claimArrival())
    );
    useEffect(() => {
        if (!arriving) return;
        const timer = setTimeout(() => setArriving(false), ARRIVAL_MS);
        return () => clearTimeout(timer);
    }, [arriving]);
    return arriving && step === "question";
};

const Steps = ({ journey }: { journey: Journey }) => {
    const { step, aim, importing, guard } = journey;
    const arriving = useArrival(journey);
    const at = progressAt(step, aim);

    const [was, setWas] = useState({ at, back: false });
    if (was.at !== at) setWas({ at, back: at < was.at });

    /* The heading takes focus as each step opens, or a screen reader stays
       on the button that has just gone and hears nothing of the new step. */
    const first = useRef(true);
    useLayoutEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        document.getElementById(TITLE_ID)?.focus({ preventScroll: true });
    }, [step, importing]);

    if (step === "finish") return STEPS.finish;
    return (
        <Frame
            at={at}
            arriving={arriving}
            look={
                step === "played_rate" || step === "spin"
                    ? "dark"
                    : step === "look"
                      ? "banner"
                      : "plain"
            }
            onBack={
                step === "question"
                    ? undefined
                    : () =>
                          guard.current
                              ? guard.current()
                              : importing
                                ? journey.closeImport()
                                : journey.back()
            }
            onSkip={
                step === "played_rate" || step === "spin"
                    ? () => journey.next("skip")
                    : undefined
            }
            leave={{
                label: journey.preview ? "Stop preview" : "Log out",
                onClick: journey.leave,
            }}
        >
            <DirectionContext value={was.back}>{STEPS[step]}</DirectionContext>
        </Frame>
    );
};

/** The welcome itself, once there's somebody with a name to welcome. */
const Welcome = ({
    user,
    preview,
    leave,
}: {
    user: MyProfile;
    preview: OnboardingAim | "" | null;
    leave: () => void;
}) => {
    const journey = useJourneyState({ user, preview, leave });
    // The corner's XP and badges wait: the finish says what was earned.
    const { toasts, dismiss } = useNotificationState();
    const atStart = useRef(toasts);
    useEffect(() => {
        // "Welcome back", said by the log-in, is no way to start this.
        atStart.current
            .filter((toast) => toast.type !== "error")
            .forEach((toast) => dismiss(toast.id));
    }, [dismiss]);
    useEffect(() => {
        setWelcomeOpen(true);
        return () => setWelcomeOpen(false);
    }, []);
    if (!journey) return <div className="h-dvh bg-surface" />;
    return (
        <JourneyContext value={journey}>
            <Steps journey={journey} />
        </JourneyContext>
    );
};

export default Welcome;
