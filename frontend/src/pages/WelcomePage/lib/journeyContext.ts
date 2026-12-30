import { createContext, useContext, type RefObject } from "react";
import type {
    MyProfile,
    Onboarding,
    OnboardingAim,
    OnboardingGenre,
    OnboardingList,
    OnboardingStep,
    ShelfGame,
    WelcomeAction,
    WelcomeEvent,
} from "@playrates/shared";
import type { ImportSource } from "../../../components/import/importSources";

/** A game they've put on a shelf during the welcome, or had there already. */
export interface PickedGame {
    logId: number;
    game: ShelfGame;
    rating: number | null;
    hours: number | null;
    /** Added in the last day with nothing else said about it, so unpicking
     *  it can take it off again. One with a history stays put. */
    fresh: boolean;
}

export interface Journey extends Onboarding {
    user: MyProfile;
    /** An admin walking through it: nothing is saved. */
    preview: boolean;
    step: OnboardingStep;
    /** One tap on the question: saves the answer and moves on. */
    answer: (aim: OnboardingAim) => void;
    setGenres: (genres: OnboardingGenre[]) => void;
    /** On to the next step, and how: "pass" where there was nothing to do. */
    next: (by?: Extract<WelcomeAction, "next" | "skip" | "pass">) => void;
    back: () => void;
    /** The import open over the covers, in the browser's history too, so
     *  its Back button closes it. */
    importing: ImportSource | null;
    openImport: (source: ImportSource) => void;
    closeImport: () => void;
    /** What Back does while something on screen would be lost by it. */
    guard: RefObject<(() => void) | null>;
    /** It brought games in: on to the next step, in the import's place. */
    finishImport: () => void;
    /** Log out, or for an admin's walk through, stop. */
    leave: () => void;
    note: (event: WelcomeEvent) => void;
    /** What a preview has picked, as nothing it picks is saved. */
    pretend: Record<OnboardingList, PickedGame[]>;
    setPretend: (
        list: OnboardingList,
        change: (was: PickedGame[]) => PickedGame[]
    ) => void;
}

export const JourneyContext = createContext<Journey | null>(null);

export const useJourney = (): Journey => {
    const journey = useContext(JourneyContext);
    if (!journey) throw new Error("useJourney needs the welcome around it");
    return journey;
};
