import { z } from "zod";
import type { AdminPerson, AdminRange } from "./admin.js";

/** The welcome's steps, in order. */
export const WELCOME_STEPS = [
  "you",
  "privacy",
  "games",
  "rate",
  "tour",
  "done",
] as const;
export type WelcomeStep = (typeof WELCOME_STEPS)[number];

/** What someone did at one. "pass" is a step with nothing to ask them, and
 *  "import" leaves the welcome for the Steam import. */
export const WELCOME_ACTIONS = [
  "open",
  "next",
  "skip",
  "pass",
  "import",
] as const;
export type WelcomeAction = (typeof WELCOME_ACTIONS)[number];

export const WelcomeEventSchema = z.object({
  step: z.enum(WELCOME_STEPS),
  action: z.enum(WELCOME_ACTIONS),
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
