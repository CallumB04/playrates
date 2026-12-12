import { z } from "zod";
import { PaginationSchema } from "./common.js";

export const GAME_REQUEST_TITLE_MAX = 120;
export const GAME_REQUEST_NOTE_MAX = 500;

/** Someone asking for a game the catalogue doesn't have. */
export const CreateGameRequestSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Say which game")
      .max(GAME_REQUEST_TITLE_MAX),
    /** Whatever helps find it: a year, a platform, a link. */
    note: z.string().trim().max(GAME_REQUEST_NOTE_MAX).optional(),
  })
  .strict();
export type CreateGameRequestInput = z.infer<typeof CreateGameRequestSchema>;

export const GAME_REQUEST_STATUSES = ["open", "added", "dismissed"] as const;
export type GameRequestStatus = (typeof GAME_REQUEST_STATUSES)[number];

export const AdminGameRequestsQuerySchema = PaginationSchema.extend({
  status: z.enum(GAME_REQUEST_STATUSES).default("open"),
});
export type AdminGameRequestsQuery = z.infer<
  typeof AdminGameRequestsQuerySchema
>;

export const ResolveGameRequestSchema = z
  .object({ status: z.enum(["added", "dismissed"]) })
  .strict();
export type ResolveGameRequestInput = z.infer<typeof ResolveGameRequestSchema>;

export interface GameRequest {
  id: number;
  title: string;
  note: string | null;
  status: GameRequestStatus;
  createdAt: string;
}

export interface AdminGameRequest extends GameRequest {
  /** Null once the account that asked is gone. */
  requester: string | null;
  /** Open requests for the same title, this one included. */
  askedCount: number;
  resolvedAt: string | null;
}
