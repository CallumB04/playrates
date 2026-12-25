import type { PatchNote, PatchNoteDraft } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";

export interface PatchNoteDraftsRepository {
  /** Newest first. */
  list(): Promise<PatchNoteDraft[]>;
  create(note: PatchNote): Promise<PatchNoteDraft>;
  /** Null when there is no such draft. */
  update(id: number, note: PatchNote): Promise<PatchNoteDraft | null>;
  /** False when there is no such draft. */
  remove(id: number): Promise<boolean>;
}

const COLUMNS = "id, note, updated_at";

const toDraft = (row: {
  id: number;
  note: unknown;
  updated_at: string;
}): PatchNoteDraft => ({
  id: row.id,
  note: row.note as PatchNote,
  updatedAt: row.updated_at,
});

export const createPatchNoteDraftsRepository = (
  db: Db,
): PatchNoteDraftsRepository => ({
  async list() {
    const { data, error } = await db
      .from("patch_note_drafts")
      .select(COLUMNS)
      .order("id", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(toDraft);
  },

  async create(note) {
    const { data, error } = await db
      .from("patch_note_drafts")
      .insert({ note })
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return toDraft(data);
  },

  async update(id, note) {
    const { data, error } = await db
      .from("patch_note_drafts")
      .update({ note, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select(COLUMNS)
      .maybeSingle();
    if (error) throw error;
    return data && toDraft(data);
  },

  async remove(id) {
    const { data, error } = await db
      .from("patch_note_drafts")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return (data ?? []).length > 0;
  },
});
