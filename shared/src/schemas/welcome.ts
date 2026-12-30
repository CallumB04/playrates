import { z } from "zod";
import type { AdminPerson, AdminRange } from "./admin.js";
import {
  ONBOARDING_STEPS,
  type OnboardingAim,
  type OnboardingGenre,
  type OnboardingStep,
} from "./onboarding.js";

/** The steps of the welcome there was before v1.2.2, in order. A tab from
 *  then still sends them, and its figures are kept apart. */
export const WELCOME_STEPS = [
  "you",
  "privacy",
  "games",
  "rate",
  "tour",
  "done",
] as const;
export type WelcomeStep = (typeof WELCOME_STEPS)[number];

/** What someone did at one. "pass" is a step with nothing to ask them;
 *  "import" was leaving the old welcome for the Steam import, and "stop" is
 *  giving up on one inside the new. */
export const WELCOME_ACTIONS = [
  "open",
  "next",
  "skip",
  "pass",
  "import",
  "back",
  "stop",
] as const;
export type WelcomeAction = (typeof WELCOME_ACTIONS)[number];

export const WELCOME_EVENT_STEPS = [
  ...WELCOME_STEPS,
  ...ONBOARDING_STEPS,
  "import",
] as const;
export type WelcomeEventStep = (typeof WELCOME_EVENT_STEPS)[number];

export const WelcomeEventSchema = z.object({
  step: z.enum(WELCOME_EVENT_STEPS),
  action: z.enum(WELCOME_ACTIONS),
  /** Which import it was, at the import step. */
  detail: z.enum(["steam", "sheet"]).optional(),
});
export type WelcomeEvent = z.infer<typeof WelcomeEventSchema>;

/** The way in as the admin sees it: what comes before the welcome too. */
export type JoinStep = "joined" | "confirmed" | "username" | WelcomeStep;

export interface AdminWelcome {
  range: AdminRange;
  /** When steps were first kept. Null until someone new opens the welcome. */
  since: string | null;
  joined: number;
  /** Left for the Steam import: a way through, not a stop. */
  imported: number;
  /** Logged at least one game, in the welcome or since. */
  logged: number;
  /** Logged one without finishing the welcome. */
  loggedEarly?: number;
  steps: {
    step: JoinStep;
    reached: number;
    skipped: number;
    /** Got here and no further. */
    stopped: number;
    /** Got past it; for the last, finished and logged a game. The rest say
     *  how, and whoever's left did what it asked. Absent from an API older
     *  than the journey. */
    passed?: number;
    passedSkipping?: number;
    nothingToAsk?: number;
    byImport?: number;
  }[];
  /** The latest to stop, newest first. */
  stuck: { person: AdminPerson; step: JoinStep; joinedAt: string }[];
}

/** One member's way through the welcome. */
export interface AdminWelcomePath {
  joinedAt: string;
  confirmedAt: string | null;
  usernameAt: string | null;
  finishedAt: string | null;
  firstLogAt: string | null;
  events: (WelcomeEvent & { at: string })[];
  errors: { message: string; path: string; at: string }[];
}

/** The same, through either way in, with what they answered. */
export interface AdminOnboardingPath extends AdminWelcomePath {
  aim: OnboardingAim | null;
  /** As first answered, before any change of mind. */
  firstAim: OnboardingAim | null;
  aimAt: string | null;
}

/** A stage of the new onboarding's line: a route's own step, or one every
 *  route shares, where "games" is whichever step adds their first ones. */
export type OnboardingStage =
  "joined" | "confirmed" | "username" | "games" | OnboardingStep;

export interface AdminOnboardingPoint {
  step: OnboardingStage;
  passed: number;
  /** Of those who passed, who pressed Skip, and who had nothing to do. */
  skipped: number;
  nothingToAsk: number;
}

/** How the people behind one answer got on. A later figure only counts
 *  those it's been long enough for. */
export interface AdminOnboardingResult {
  answer: "everyone" | "none" | OnboardingAim;
  joined: number;
  finished: number;
  /** Their first 24 hours: games added in all, and who added three. */
  dayOne: { of: number; games: number; three: number };
  backWeek: { back: number; of: number };
  backMonth: { back: number; of: number };
}

export interface AdminOnboarding {
  range: AdminRange;
  /** When the first person got it. Null until someone does. */
  since: string | null;
  changed: number;
  /** Start to finish, for the person in the middle. */
  typicalSeconds: number | null;
  /** "everyone" is always there; an answer only once someone gives it. */
  results: AdminOnboardingResult[];
  journeys: Partial<Record<"everyone" | OnboardingAim, AdminOnboardingPoint[]>>;
  /** Of those who came for something new, most picked first. */
  genres: { genre: OnboardingGenre; people: number }[];
  imports: { kind: "steam" | "sheet"; started: number; finished: number }[];
  devices: { device: "phone" | "computer"; joined: number; finished: number }[];
}
