import type {
    SheetImportInput,
    SheetImportResult,
    SheetMatch,
} from "@playrates/shared";
import { api } from "../client";

/** Each name's best game, SHEET_MATCH_BATCH names at most. */
export const matchSheetTitles = async (
    titles: string[]
): Promise<SheetMatch[]> =>
    (await api.post<SheetMatch[]>("/me/import/sheet/match", { titles })).data;

export const importSheet = async (
    input: SheetImportInput
): Promise<SheetImportResult> =>
    (await api.post<SheetImportResult>("/me/import/sheet", input)).data;
