import { z } from "zod";
import { listQuery } from "./common.js";
import type { Game } from "./game.js";

/** What brings someone here. "around" is Just looking around, which
 *  isn't offered any more: it goes the way of "played", for whoever chose it. */
export const ONBOARDING_AIMS = ["played", "backlog", "new", "around"] as const;
export type OnboardingAim = (typeof ONBOARDING_AIMS)[number];

/** Every step there is, whichever way someone goes. */
export const ONBOARDING_STEPS = [
  "question",
  "played",
  "played_rate",
  "backlog",
  "spin",
  "genres",
  "wishlist",
  "look",
  "visibility",
  "finish",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

const MIDDLE: Record<OnboardingAim, OnboardingStep[]> = {
  played: ["played", "played_rate"],
  backlog: ["backlog", "spin"],
  new: ["genres", "wishlist"],
  around: ["played", "played_rate"],
};

/** The steps for an answer, in order; without one, only the question. */
export const onboardingRoute = (aim: OnboardingAim | null): OnboardingStep[] =>
  aim
    ? ["question", ...MIDDLE[aim], "look", "visibility", "finish"]
    : ["question"];

/** The kinds of game to pick from, by the names people use for them. */
export const ONBOARDING_GENRES = [
  "adventure",
  "shooter",
  "rpg",
  "platformer",
  "racing",
  "sports",
  "cosy",
  "horror",
  "puzzle",
  "strategy",
  "fighting",
  "sandbox",
] as const;
export type OnboardingGenre = (typeof ONBOARDING_GENRES)[number];
export const ONBOARDING_GENRE_LABELS: Record<OnboardingGenre, string> = {
  adventure: "Adventure",
  shooter: "Shooter",
  rpg: "RPG",
  platformer: "Platformer",
  racing: "Racing",
  sports: "Sports",
  cosy: "Cosy",
  horror: "Horror",
  puzzle: "Puzzle",
  strategy: "Strategy",
  fighting: "Fighting",
  sandbox: "Sandbox",
};
/** How many to pick. The API takes more, for an answer from before. */
export const MIN_ONBOARDING_GENRES = 1;
export const MAX_ONBOARDING_GENRES = 4;

export interface Onboarding {
  aim: OnboardingAim | null;
  /** Where to pick it up. */
  step: OnboardingStep;
  genres: OnboardingGenre[];
}

export const UpdateOnboardingSchema = z
  .object({
    aim: z.enum(ONBOARDING_AIMS).optional(),
    step: z.enum(ONBOARDING_STEPS).optional(),
    genres: z.array(z.enum(ONBOARDING_GENRES)).max(12).optional(),
    device: z.enum(["phone", "computer"]).optional(),
  })
  .strict();
export type UpdateOnboardingInput = z.infer<typeof UpdateOnboardingSchema>;

export const ONBOARDING_LISTS = ["played", "backlog", "wishlist"] as const;
export type OnboardingList = (typeof ONBOARDING_LISTS)[number];
export const ONBOARDING_PAGE = 30;

export const OnboardingGamesQuerySchema = z
  .object({
    list: z.enum(ONBOARDING_LISTS),
    genres: listQuery(z.enum(ONBOARDING_GENRES)),
    page: z.coerce.number().int().min(1).max(20).default(1),
  })
  .strict();

/** popular, one they may not know, or one that isn't out yet. */
export type OnboardingGameKind = "popular" | "lesser" | "upcoming";
export interface OnboardingGames {
  data: (Game & { kind: OnboardingGameKind })[];
  /** Whether there are more after these. */
  more: boolean;
}

/** A background to start with, from a game they've just picked. */
export interface OnboardingBackground {
  gameId: number;
  title: string;
  url: string;
  thumbUrl: string;
}
export const OnboardingBackgroundSchema = z
  .object({
    gameId: z.number().int().positive(),
    url: z.string().url().max(500),
  })
  .strict();
