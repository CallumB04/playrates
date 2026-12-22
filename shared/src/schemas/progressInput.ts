import { z } from "zod";
import {
  FRAME_KEYS,
  NO_FRAME,
  CARD_THEME_KEYS,
  NAME_FONT_KEYS,
  NAME_COLOUR_KEYS,
  BADGE_KEYS,
  SHOP_ITEM_KEYS,
  LEADERBOARD_PERIODS,
} from "./progress.js";

/* What the API checks input against. Apart from progress.ts, which the app's
   first page needs, so zod loads only with the pages that use it. */

export const FrameChoiceSchema = z.enum([...FRAME_KEYS, NO_FRAME]);

export const BuyBackgroundSchema = z
  .object({
    gameId: z.number().int().positive(),
    url: z.string().url().max(500),
  })
  .strict();

export const LeaderboardQuerySchema = z.object({
  period: z.enum(LEADERBOARD_PERIODS).default("week"),
});

export const SeenSchema = z
  .object({
    xpEventId: z.number().int().nonnegative().optional(),
    badges: z
      .array(
        z.object({
          badge: z.string().max(40),
          metal: z.number().int().min(1).max(4),
        }),
      )
      .max(100)
      .optional(),
  })
  .strict();

export const StyleSchema = z
  .object({
    frame: FrameChoiceSchema.nullable().optional(),
    cardTheme: z.enum(CARD_THEME_KEYS).optional(),
    nameFont: z.enum(NAME_FONT_KEYS).optional(),
    nameColour: z.enum(NAME_COLOUR_KEYS).optional(),
    showcase: z.array(z.enum(BADGE_KEYS)).max(8).optional(),
    pinnedLists: z.array(z.number().int().positive()).max(3).optional(),
    pinnedReviews: z.array(z.number().int().positive()).max(3).optional(),
  })
  .strict();

export type StyleInput = z.infer<typeof StyleSchema>;

export const ReferralSchema = z
  .object({ username: z.string().trim().min(1).max(40) })
  .strict();

export const SwapQuestSchema = z
  .object({ slot: z.number().int().min(0).max(2) })
  .strict();

export const ShopItemParamSchema = z.object({ item: z.enum(SHOP_ITEM_KEYS) });

/** Buying an item for a friend. */
export const GiftSchema = z
  .object({ username: z.string().trim().min(1).max(40) })
  .strict();
