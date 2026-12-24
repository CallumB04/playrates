import { z } from "zod";
import { PaginationSchema } from "./common.js";
import type { ProfileAccent } from "./profileAccent.js";

export const FEEDBACK_KINDS = ["idea", "problem", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** As the box and the admin's list name them. */
export const FEEDBACK_KIND_LABELS: Record<FeedbackKind, string> = {
  idea: "Idea",
  problem: "Problem",
  other: "Something else",
};

export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_SCORES = [1, 2, 3, 4, 5] as const;

/** How many one member can send in a day. */
export const FEEDBACK_PER_DAY = 5;

export const CreateFeedbackSchema = z
  .object({
    /** How likely they'd recommend PlayRates, 1 to 5. */
    rating: z.number().int().min(1).max(5).optional(),
    kind: z.enum(FEEDBACK_KINDS).default("other"),
    message: z.string().trim().min(1).max(FEEDBACK_MESSAGE_MAX).optional(),
    /** The page they were on: a path of this site, without its search. */
    page: z
      .string()
      .max(200)
      .regex(/^\/(?![/\\])[^?#\s]*$/)
      .optional(),
  })
  .strict()
  .refine((f) => f.rating !== undefined || f.message !== undefined, {
    message: "Pick a score or write something",
  });

export type CreateFeedbackInput = z.input<typeof CreateFeedbackSchema>;

export const FEEDBACK_FILTERS = ["unread", "read", "all"] as const;
export type FeedbackFilter = (typeof FEEDBACK_FILTERS)[number];

export const AdminFeedbackQuerySchema = PaginationSchema.extend({
  show: z.enum(FEEDBACK_FILTERS).default("unread"),
  kind: z.enum(FEEDBACK_KINDS).optional(),
});
export type AdminFeedbackQuery = z.infer<typeof AdminFeedbackQuerySchema>;

export const MarkFeedbackSchema = z.object({ read: z.boolean() }).strict();
export type MarkFeedbackInput = z.infer<typeof MarkFeedbackSchema>;

export interface AdminFeedback {
  id: number;
  from: { username: string; avatarUrl: string | null; accent: ProfileAccent };
  rating: number | null;
  /** Null with only a score. */
  kind: FeedbackKind | null;
  message: string | null;
  page: string | null;
  createdAt: string;
  readAt: string | null;
}

/** One score a person, the latest they gave. */
export interface FeedbackSummary {
  /** Null before anyone has given one. */
  average: number | null;
  people: number;
  /** How many gave 1, 2, 3, 4 and 5. */
  scores: number[];
  /** The average at the end of each week, oldest first, from the first week
   *  that had one. */
  trend: { at: string; average: number; people: number }[];
}
