import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PatchNote } from "@playrates/shared";
import {
    deletePatchNoteDraft,
    fetchPatchNoteDrafts,
    publishPatchNoteDraft,
    queryKeys,
    savePatchNoteDraft,
} from "../../api";

export const usePatchNoteDrafts = (enabled = true) =>
    useQuery({
        queryKey: queryKeys.admin.patchNoteDrafts,
        queryFn: fetchPatchNoteDrafts,
        enabled,
    });

export const usePatchNoteDraftMutations = () => {
    const client = useQueryClient();
    const refresh = () =>
        client.invalidateQueries({ queryKey: queryKeys.admin.patchNoteDrafts });
    return {
        save: useMutation({
            mutationFn: ({ id, note }: { id?: number; note: PatchNote }) =>
                savePatchNoteDraft(note, id),
            onSuccess: refresh,
        }),
        remove: useMutation({
            mutationFn: (id: number) => deletePatchNoteDraft(id),
            onSuccess: refresh,
        }),
        publish: useMutation({
            mutationFn: ({ id, note }: { id: number; note: PatchNote }) =>
                publishPatchNoteDraft(id, note),
            onSuccess: () =>
                Promise.all([
                    refresh(),
                    client.invalidateQueries({
                        queryKey: queryKeys.community.all,
                    }),
                    client.invalidateQueries({
                        queryKey: queryKeys.admin.patchNotes,
                    }),
                ]),
        }),
    };
};
