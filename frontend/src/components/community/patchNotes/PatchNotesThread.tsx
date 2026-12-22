import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Plus } from "lucide-react";
import type {
    CommunityMessage,
    PatchNote,
    ThreadDetail,
} from "@playrates/shared";
import BrandPattern from "../../ui/BrandPattern";
import Button from "../../ui/Button";
import { cardClass } from "../../ui/cardClass";
import { EmptyNote } from "../../ui/EmptyPlate";
import { useAdminPatchNotes } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { formatCountOf, formatDate } from "../../../lib/format";
import MessageItem, { type MessageActions } from "../MessageItem";
import PatchNoteNotify from "../PatchNoteNotify";
import { chaptersOf, linkedRelease, reaching, type Chapter } from "./chapters";
import PatchNoteEditor from "./PatchNoteEditor";
import PatchNoteView from "./PatchNoteView";
import ReleaseJump from "./ReleaseJump";
import { splitReleaseTitle } from "./releaseTitle";

const CHAPTERS_AT_ONCE = 5;
const PATCHES_SHOWN = 3;

/** A release as a message: what changed, its reactions, and what whoever
 *  wrote it can do to it. */
type DrawRelease = (
    message: CommunityMessage,
    extra: { header: ReactNode; size: "large" | "small"; className?: string }
) => ReactNode;

const titleOf = (message: CommunityMessage) =>
    message.patchNote
        ? splitReleaseTitle(message.patchNote.title)
        : { version: null, name: null };

/** The cover of a big release: its number, over the logo's pattern. */
const ReleaseCover = ({
    message,
    ground,
}: {
    message: CommunityMessage;
    ground: string;
}) => {
    const { version } = titleOf(message);
    return (
        <div className="relative isolate flex h-32 flex-col justify-end overflow-hidden rounded-lg p-4 shadow-lifted lg:sticky lg:top-24 lg:aspect-3/4 lg:h-auto lg:p-5">
            <span aria-hidden className="absolute inset-0 -z-10">
                <BrandPattern cell={91} lit="none" className={ground} />
                <span className="absolute inset-0 bg-linear-to-t from-black/65 via-black/15 to-transparent" />
            </span>
            {/* Said by the heading beside it, with the release's name. */}
            <span
                aria-hidden
                className={cn(
                    "font-display leading-[0.85] font-semibold tracking-[-0.05em] text-white tabular-nums",
                    // v12.10 has to fit the same cover as v1.2.
                    (version?.length ?? 0) > 4
                        ? "text-[44px] lg:text-[56px]"
                        : "text-[52px] lg:text-[76px]"
                )}
            >
                {version}
            </span>
            <time
                dateTime={message.createdAt}
                className="mt-2.5 text-body-sm font-medium text-white/85 lg:mt-4"
            >
                {formatDate(message.createdAt)}
            </time>
        </div>
    );
};

const Patches = ({
    patches,
    linked,
    draw,
}: {
    patches: CommunityMessage[];
    linked: number | null;
    draw: DrawRelease;
}) => {
    const [all, setAll] = useState(false);
    const shown = all
        ? patches.length
        : reaching(
              PATCHES_SHOWN,
              patches.findIndex((p) => p.id === linked)
          );
    const more = patches.length - shown;

    return (
        <div className="flex flex-col">
            {patches.slice(0, shown).map((patch) => {
                const { version, name } = titleOf(patch);
                return (
                    <div key={patch.id} className="border-t border-subtle py-5">
                        {draw(patch, {
                            size: "small",
                            header: patch.patchNote && (
                                <header className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                                    <h3 className="font-display text-base font-semibold text-content tabular-nums">
                                        {version ?? name}
                                        {version && name && (
                                            <span className="ml-2.5 font-medium">
                                                {name}
                                            </span>
                                        )}
                                    </h3>
                                    <time
                                        dateTime={patch.createdAt}
                                        className="text-label-sm text-content-muted"
                                    >
                                        {formatDate(patch.createdAt)}
                                    </time>
                                </header>
                            ),
                        })}
                    </div>
                );
            })}
            {more > 0 && (
                <div className="border-t border-subtle pt-4">
                    <Button
                        variant="secondary"
                        className="w-full sm:w-auto"
                        onClick={() => setAll(true)}
                    >
                        Show {formatCountOf(more, "earlier update")}
                    </Button>
                </div>
            )}
        </div>
    );
};

const ReleaseChapter = ({
    chapter: { major, patches },
    ground,
    linked,
    draw,
}: {
    chapter: Chapter;
    ground: string;
    linked: number | null;
    draw: DrawRelease;
}) => {
    const { version, name } = titleOf(major);
    return (
        <section className="grid items-start gap-x-10 gap-y-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <ReleaseCover message={major} ground={ground} />
            <div className="flex min-w-0 flex-col gap-6 lg:pt-1">
                {draw(major, {
                    size: "large",
                    // A link to it brings its cover into view too, where
                    // that sits above.
                    className: "max-lg:scroll-mt-60",
                    header: major.patchNote && (
                        <h2 className="font-display text-[24px] leading-tight font-semibold tracking-[-0.02em] text-content sm:text-[32px]">
                            <span className={name ? "sr-only" : undefined}>
                                {version}{" "}
                            </span>
                            {name}
                        </h2>
                    ),
                })}
                {patches.length > 0 && (
                    <Patches patches={patches} linked={linked} draw={draw} />
                )}
            </div>
        </section>
    );
};

/**
 * The official thread, as a changelog: a chapter for each big release,
 * newest first, with the small ones since then under it. Nobody replies;
 * everyone can react.
 */
const PatchNotesThread = ({
    detail,
    viewerId,
    actions,
    landedOn,
    onPost,
}: {
    detail: ThreadDetail;
    viewerId: string | undefined;
    actions: MessageActions;
    /** The release a link landed on. */
    landedOn: number | null;
    onPost: (note: PatchNote) => Promise<unknown>;
}) => {
    const chapters = chaptersOf(detail.messages);
    const [writing, setWriting] = useState(false);
    const [chapterCount, setChapterCount] = useState(CHAPTERS_AT_ONCE);
    // Drawn before the page looks for it to scroll to.
    const linked = linkedRelease(useLocation().hash);
    const shown = reaching(
        chapterCount,
        chapters.findIndex(({ major, patches }) =>
            [major, ...patches].some((release) => release.id === linked)
        )
    );
    // Only whoever can post here can tell everyone about it.
    const { data: sendable } = useAdminPatchNotes(detail.canPost);

    const draw: DrawRelease = (message, { header, size, className }) => {
        const note = sendable?.find((n) => n.messageId === message.id);
        return (
            <MessageItem
                message={message}
                viewerId={viewerId}
                actions={actions}
                header={header || undefined}
                noteView={
                    message.patchNote && (
                        <PatchNoteView
                            note={message.patchNote}
                            showTitle={false}
                            size={size}
                            className="mt-3 mb-4"
                        />
                    )
                }
                extraActions={note && <PatchNoteNotify note={note} />}
                highlighted={landedOn === message.id}
                showEdited={false}
                linkify
                className={className}
            />
        );
    };

    return (
        <>
            <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
                <h1 className="font-display text-title text-content">
                    {detail.thread.title}
                </h1>
                <ReleaseJump chapters={chapters} />
                {/* Where only whoever writes them sees it. */}
                {detail.canPost && !writing && (
                    <Button
                        variant="secondary"
                        onClick={() => setWriting(true)}
                        className="w-full sm:w-auto"
                    >
                        <Plus size={15} aria-hidden />
                        Write patch notes
                    </Button>
                )}
            </header>

            {writing && (
                <section className={cardClass("flex flex-col gap-3")}>
                    <h2 className="font-display text-base font-semibold text-content">
                        New patch notes
                    </h2>
                    <PatchNoteEditor
                        submitLabel="Publish"
                        onCancel={() => setWriting(false)}
                        onSubmit={async (note) => {
                            await onPost(note);
                            setWriting(false);
                        }}
                    />
                </section>
            )}

            {chapters.length === 0 ? (
                <EmptyNote>No patch notes yet.</EmptyNote>
            ) : (
                <div className="mt-3 flex flex-col gap-12 lg:mt-6 lg:gap-16">
                    {chapters.slice(0, shown).map((chapter, i) => (
                        <ReleaseChapter
                            key={chapter.major.id}
                            chapter={chapter}
                            linked={linked}
                            draw={draw}
                            // The newest is the brightest. The others go by
                            // their place from the first, so they keep their
                            // colour as more come out.
                            ground={
                                i === 0
                                    ? "brand-ground"
                                    : (chapters.length - i) % 2
                                      ? "brand-ground-deep"
                                      : "brand-ground-ink"
                            }
                        />
                    ))}
                    {shown < chapters.length && (
                        <Button
                            variant="secondary"
                            className="w-full sm:w-auto sm:self-center"
                            onClick={() =>
                                setChapterCount(shown + CHAPTERS_AT_ONCE)
                            }
                        >
                            Show older versions
                        </Button>
                    )}
                </div>
            )}
        </>
    );
};

export default PatchNotesThread;
