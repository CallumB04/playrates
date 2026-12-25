import { useState } from "react";
import type { PatchNoteDraft } from "@playrates/shared";
import Button from "../../ui/Button";
import { cardClass } from "../../ui/cardClass";
import ConfirmPopup from "../../ui/ConfirmPopup";
import { useNotify } from "../../../contexts/NotificationContext";
import {
    usePatchNoteDraftMutations,
    usePatchNoteDrafts,
} from "../../../hooks/queries/usePatchNoteDrafts";
import { formatCountOf, relativeTime } from "../../../lib/format";
import PatchNoteEditor from "./PatchNoteEditor";

const Draft = ({ draft }: { draft: PatchNoteDraft }) => {
    const [open, setOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const { save, remove, publish } = usePatchNoteDraftMutations();
    const notify = useNotify();
    const { id, note } = draft;

    return (
        <li className="border-t border-subtle py-3 first:border-t-0 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-content">
                        {note.title}
                    </h3>
                    <p className="text-label-sm text-content-muted">
                        {formatCountOf(note.items.length, "change")} · saved{" "}
                        {relativeTime(draft.updatedAt)}
                    </p>
                </div>
                {!open && (
                    <div className="flex gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => setDeleting(true)}
                        >
                            Delete
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setOpen(true)}
                        >
                            Open
                        </Button>
                    </div>
                )}
            </div>
            {open && (
                <div className="mt-4">
                    <PatchNoteEditor
                        initial={note}
                        submitLabel="Publish"
                        onCancel={() => setOpen(false)}
                        onSaveDraft={async (edited) => {
                            try {
                                await save.mutateAsync({ id, note: edited });
                                notify("Draft saved", "success");
                                setOpen(false);
                            } catch {
                                notify("The draft didn’t save", "error");
                            }
                        }}
                        onSubmit={async (edited) => {
                            try {
                                await publish.mutateAsync({ id, note: edited });
                                notify("Published", "success");
                            } catch {
                                notify("It didn’t publish", "error");
                            }
                        }}
                    />
                </div>
            )}
            {deleting && (
                <ConfirmPopup
                    title="Delete this draft?"
                    body={`“${note.title}” hasn’t been published, and can’t be brought back.`}
                    confirmLabel="Delete"
                    isPending={remove.isPending}
                    onConfirm={() =>
                        remove.mutate(id, {
                            onError: () =>
                                notify("The draft didn’t delete", "error"),
                            onSettled: () => setDeleting(false),
                        })
                    }
                    onClose={() => setDeleting(false)}
                />
            )}
        </li>
    );
};

/** Releases written and waiting to be published. Only whoever can publish
 *  them ever sees this. */
const PatchNoteDrafts = () => {
    const { data: drafts } = usePatchNoteDrafts();
    if (!drafts?.length) return null;
    return (
        <section className={cardClass("flex flex-col gap-3")}>
            <h2 className="text-label text-content-muted">
                Drafts · only admins see these
            </h2>
            <ul>
                {drafts.map((draft) => (
                    <Draft key={draft.id} draft={draft} />
                ))}
            </ul>
        </section>
    );
};

export default PatchNoteDrafts;
