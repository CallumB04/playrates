import type { Review, RichTextDoc } from "@playrates/shared";
import type { ReviewRow } from "../../types/database.types.js";

export const toReview = (row: ReviewRow): Review => ({
  id: row.id,
  gameId: row.game_id,
  logId: row.log_id,
  body: row.body,
  // Checked on the way in, so read back as it was written.
  richBody: (row.rich_body as RichTextDoc | null | undefined) ?? null,
  isPublic: row.is_public,
  containsSpoilers: row.contains_spoilers ?? false,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});
