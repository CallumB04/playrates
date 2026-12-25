import type {
    CommunityMessage,
    PatchNote,
    PatchNoteDraft,
} from "@playrates/shared";
import { api } from "../client";

const PATH = "/admin/patch-note-drafts";

export const fetchPatchNoteDrafts = async (): Promise<PatchNoteDraft[]> =>
    (await api.get<PatchNoteDraft[]>(PATH)).data;

/** A new draft, or a change to one. */
export const savePatchNoteDraft = async (
    note: PatchNote,
    id?: number
): Promise<PatchNoteDraft> =>
    (id === undefined
        ? await api.post<PatchNoteDraft>(PATH, note)
        : await api.put<PatchNoteDraft>(`${PATH}/${id}`, note)
    ).data;

export const deletePatchNoteDraft = async (id: number): Promise<void> => {
    await api.delete(`${PATH}/${id}`);
};

/** Puts it in the patch notes as given, and the draft is gone. */
export const publishPatchNoteDraft = async (
    id: number,
    note: PatchNote
): Promise<CommunityMessage> =>
    (await api.post<CommunityMessage>(`${PATH}/${id}/publish`, note)).data;
