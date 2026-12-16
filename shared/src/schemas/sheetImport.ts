import { z } from "zod";
import { GameStatusSchema, PlayedStatusSchema } from "./gameLog.js";

/**
 * Importing a spreadsheet: the file is read in the browser, its columns
 * chosen there, and only the names to match and the games to add are
 * sent. The file itself never leaves the member's device.
 */

/** The most rows one import reads or adds. */
export const SHEET_IMPORT_MAX = 2000;
/** The most names one match request looks up. */
export const SHEET_MATCH_BATCH = 100;

export const SheetMatchSchema = z
  .object({
    titles: z
      .array(z.string().trim().min(1).max(300))
      .min(1)
      .max(SHEET_MATCH_BATCH),
  })
  .strict();

/** The game a row's name was matched to, if any. */
export interface SheetMatch {
  game: {
    id: number;
    title: string;
    coverUrl: string | null;
    releaseDate: string | null;
  } | null;
  /** The title, or one of its other names, exactly: ticked to start with. */
  sure: boolean;
  /** On the member's shelves already: only its blanks are filled. */
  logged: boolean;
}

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const SheetImportRowSchema = z
  .object({
    gameId: z.number().int().positive(),
    status: GameStatusSchema,
    playedStatus: PlayedStatusSchema.nullish(),
    rating: z
      .number()
      .min(0.5)
      .max(10)
      .refine((n) => Number.isInteger(n * 2), "Half points only")
      .nullish(),
    hours: z.number().min(0).max(99_999).nullish(),
    system: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(60)
      .nullish(),
    startDate: IsoDate.nullish(),
    finishDate: IsoDate.nullish(),
  })
  .strict()
  .refine(
    (r) => !r.startDate || !r.finishDate || r.finishDate >= r.startDate,
    "Finish date must be on or after the start date",
  );
export type SheetImportRow = z.infer<typeof SheetImportRowSchema>;

export const SheetImportSchema = z
  .object({
    games: z
      .array(SheetImportRowSchema)
      .min(1)
      .max(SHEET_IMPORT_MAX)
      .refine(
        (games) => new Set(games.map((g) => g.gameId)).size === games.length,
        "Each game once",
      ),
  })
  .strict();
export type SheetImportInput = z.infer<typeof SheetImportSchema>;

export interface SheetImportResult {
  added: number;
  /** Already on the shelves, with blanks filled from the sheet. */
  updated: number;
  /** Already on the shelves, with nothing to fill. */
  skipped: number;
}
