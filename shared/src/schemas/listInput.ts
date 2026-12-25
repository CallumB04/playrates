import { z } from "zod";
import { PaginationSchema } from "./common.js";
import { ProfileVisibilitySchema } from "./profile.js";
import { ProfileAccentSchema } from "./profileAccentInput.js";
import {
  MAX_LIST_GAMES,
  MAX_LIST_COVERS,
  LIST_NAME_MAX,
  LIST_DESCRIPTION_MAX,
  LIST_KINDS,
  TIERS,
  LIST_SORTS,
} from "./list.js";

/* What the API checks input against. Apart from list.ts, which the app's
   first page needs, so zod loads only with the pages that use it. */

const uniqueIds = (max: number) =>
  z
    .array(z.number().int().positive())
    .max(max)
    .refine((ids) => new Set(ids).size === ids.length, "Each game once");

const ListFieldsSchema = z.object({
  name: z.string().trim().min(1, "Give it a name").max(LIST_NAME_MAX),
  description: z.string().trim().max(LIST_DESCRIPTION_MAX),
  visibility: ProfileVisibilitySchema,
  /** None until its owner picks one. */
  colour: ProfileAccentSchema.nullable(),
  ranked: z.boolean(),
  /** Wins over ranked when both come; ranked alone is from an older tab. */
  kind: z.enum(LIST_KINDS),
});

export const CreateListSchema = ListFieldsSchema.partial({
  description: true,
  visibility: true,
  colour: true,
  ranked: true,
  kind: true,
})
  .extend({
    /** Games to start it with: Add to list's "New list" passes the one. */
    gameIds: uniqueIds(MAX_LIST_GAMES).optional(),
  })
  .strict();

export type CreateListInput = z.infer<typeof CreateListSchema>;

export const UpdateListSchema = ListFieldsSchema.partial()
  .extend({
    /** The covers, in order; null goes back to the first four games. */
    coverGameIds: uniqueIds(MAX_LIST_COVERS).nullable().optional(),
  })
  .strict();

export type UpdateListInput = z.infer<typeof UpdateListSchema>;

/** The whole list's games, in order. Leaving one out removes it. */
export const SetListGamesSchema = z
  .object({ gameIds: uniqueIds(MAX_LIST_GAMES) })
  .strict();

/** A tier list's games, in order, each with its tier or null for
 *  unplaced. Leaving one out removes it. */
export const SetListTiersSchema = z
  .object({
    games: z
      .array(
        z
          .object({
            gameId: z.number().int().positive(),
            tier: z.enum(TIERS).nullable(),
          })
          .strict(),
      )
      .max(MAX_LIST_GAMES)
      .refine(
        (games) => new Set(games.map((g) => g.gameId)).size === games.length,
        "Each game once",
      ),
  })
  .strict();

export type SetListTiersInput = z.infer<typeof SetListTiersSchema>;

export const AddListGameSchema = z
  .object({ gameId: z.number().int().positive() })
  .strict();

export const ListsQuerySchema = PaginationSchema.extend({
  sort: z.enum(LIST_SORTS).default("new"),
});

export const MyListsQuerySchema = z.object({
  /** Marks the lists this game is in, for Add to list. */
  gameId: z.coerce.number().int().positive().optional(),
});

export const ListIdParamSchema = z.object({
  listId: z.coerce.number().int().positive(),
});

export const ListGameParamSchema = ListIdParamSchema.extend({
  gameId: z.coerce.number().int().positive(),
});

export const GameListsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(6),
});
