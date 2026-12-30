import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown, Plus } from "lucide-react";
import {
    groupedItems,
    paragraphsOf,
    PATCH_NOTE_GROUP_NAMES,
    type CommunityMessage,
    type PatchNote,
    type ThreadDetail,
} from "@playrates/shared";
import BrandPattern from "../../ui/BrandPattern";
import Button from "../../ui/Button";
import { cardClass } from "../../ui/cardClass";
import { EmptyNote } from "../../ui/EmptyPlate";
import ShowMoreToggle from "../../ui/ShowMoreToggle";
import { usePatchNoteDraftMutations } from "../../../hooks/queries/usePatchNoteDrafts";
import { useAdminPatchNotes } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { formatCountOf, formatDate } from "../../../lib/format";
import MessageItem, { type MessageActions } from "../MessageItem";
import PatchNoteNotify from "../PatchNoteNotify";
import { chaptersOf, linkedRelease, reaching, type Chapter } from "./chapters";
import { KIND_TONES } from "./kindTones";
import PatchNoteDrafts from "./PatchNoteDrafts";
import PatchNoteEditor from "./PatchNoteEditor";
import PatchNoteView from "./PatchNoteView";
import { splitReleaseTitle } from "./releaseTitle";

const CHAPTERS_AT_ONCE = 5;
const PATCHES_SHOWN = 3;

/** A release as a message: what changed, its reactions, and what whoever
 *  wrote it can do to it. */
type DrawRelease = (
    message: CommunityMessage,
    extra: {
        header: ReactNode;
        size: "large" | "small";
        full?: boolean;
        className?: string;
    }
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
        <div className="relative isolate flex h-32 flex-col justify-end overflow-hidden rounded-lg p-4 shadow-lifted lg:aspect-3/4 lg:h-auto lg:p-5">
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

/** What's in a closed release: how many changes of each kind, or the start of
 *  its message where it's only that. */
const Contents = ({ note }: { note: PatchNote }) =>
    note.items.length > 0 ? (
        <ul className="flex flex-wrap gap-x-3.5 gap-y-0.5 sm:gap-x-5">
            {groupedItems(note.items).map(({ kind, items }) => (
                <li
                    key={kind}
                    className={cn(
                        "font-medium whitespace-nowrap tabular-nums",
                        KIND_TONES[kind].ink
                    )}
                >
                    {items.length} {PATCH_NOTE_GROUP_NAMES[kind].toLowerCase()}
                </li>
            ))}
        </ul>
    ) : (
        <p className="max-sm:line-clamp-2 sm:truncate">
            {paragraphsOf(note.intro)[0]}
        </p>
    );

/** A small release, as one line: its number, what's in it and when.
 *  It opens where it stands. */
const PatchRow = ({
    patch,
    fresh,
    linked,
    draw,
}: {
    patch: CommunityMessage;
    /** The newest release there is, so it's open already. */
    fresh: boolean;
    linked: boolean;
    draw: DrawRelease;
}) => {
    const [chosen, setChosen] = useState<boolean | null>(null);
    const open = chosen ?? (fresh || linked);
    const { version, name } = titleOf(patch);
    return (
        <li
            // The open release carries its own.
            id={open ? undefined : `message-${patch.id}`}
            className="scroll-mt-24 border-b border-subtle"
        >
            <div className="group relative grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-3 gap-y-0.5 py-3.5 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto_auto] sm:gap-x-6">
                <h3
                    className={cn(
                        "font-display font-semibold text-content tabular-nums",
                        fresh ? "text-section leading-tight" : "text-base"
                    )}
                >
                    <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setChosen(!open)}
                        // The whole line presses it.
                        className="cursor-pointer rounded-xs text-left before:absolute before:inset-0 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                    >
                        {version ?? name}
                    </button>
                </h3>
                <div
                    className={cn(
                        "min-w-0 text-body-sm text-content-secondary max-sm:order-last max-sm:col-span-full",
                        open && "max-sm:hidden sm:invisible"
                    )}
                >
                    {patch.patchNote && <Contents note={patch.patchNote} />}
                </div>
                <time
                    dateTime={patch.createdAt}
                    className="text-label-sm text-content-muted"
                >
                    {formatDate(patch.createdAt)}
                </time>
                <ChevronDown
                    size={16}
                    aria-hidden
                    className={cn(
                        "self-center text-content-muted transition-transform duration-200 group-hover:text-content",
                        open && "rotate-180"
                    )}
                />
            </div>
            {open && (
                <div className="pb-5">
                    {draw(patch, {
                        size: "small",
                        // Said by the line above.
                        header: <></>,
                        full: !fresh,
                    })}
                </div>
            )}
        </li>
    );
};

const Patches = ({
    patches,
    newest,
    linked,
    draw,
}: {
    patches: CommunityMessage[];
    /** Whether the first of these is the newest release of all. */
    newest: boolean;
    linked: number | null;
    draw: DrawRelease;
}) => {
    const [all, setAll] = useState(false);
    const shown = reaching(
        // One over is just shown: a button costs as much room.
        all || patches.length <= PATCHES_SHOWN + 1
            ? patches.length
            : PATCHES_SHOWN,
        patches.findIndex((p) => p.id === linked)
    );
    const more = patches.length - shown;

    return (
        <div
            className={cn(
                "flex min-w-0 flex-col gap-3",
                newest && "max-lg:order-first"
            )}
        >
            <ol className="flex flex-col border-t border-subtle">
                {patches.slice(0, shown).map((patch, i) => (
                    <PatchRow
                        key={patch.id}
                        patch={patch}
                        fresh={newest && i === 0}
                        linked={patch.id === linked}
                        draw={draw}
                    />
                ))}
            </ol>
            {more > 0 && (
                <ShowMoreToggle
                    open={false}
                    onToggle={() => setAll(true)}
                    moreLabel={`Show ${formatCountOf(more, "earlier version")}`}
                    className="self-start"
                />
            )}
        </div>
    );
};

/** One big release and the small ones since, newest first all the way down:
 *  the small ones as lines, then the big one in full. */
const ReleaseChapter = ({
    chapter: { major, patches },
    newest,
    ground,
    linked,
    draw,
}: {
    chapter: Chapter;
    newest: boolean;
    ground: string;
    linked: number | null;
    draw: DrawRelease;
}) => {
    const { version, name } = titleOf(major);
    return (
        <section className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <ReleaseCover message={major} ground={ground} />
            {/* On a phone these stack with the cover: the newest release goes
                over it, so what came last is always first on the page. */}
            <div className="min-w-0 max-lg:contents lg:flex lg:flex-col lg:gap-8">
                {patches.length > 0 && (
                    <Patches
                        patches={patches}
                        newest={newest}
                        linked={linked}
                        draw={draw}
                    />
                )}
                {draw(major, {
                    size: "large",
                    // A link to it brings its cover into view too, where
                    // that sits above.
                    className:
                        patches.length > 0 ? undefined : "max-lg:scroll-mt-60",
                    header: major.patchNote && (
                        <h2 className="font-display text-2xl leading-tight font-semibold tracking-[-0.02em] text-content sm:text-3xl">
                            <span className={name ? "sr-only" : undefined}>
                                {version}{" "}
                            </span>
                            {name}
                        </h2>
                    ),
                })}
            </div>
        </section>
    );
};

/**
 * The official thread, as a changelog: a chapter for each big release,
 * newest first, with the small ones since then above it. Nobody replies;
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
    const { save } = usePatchNoteDraftMutations();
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

    const draw: DrawRelease = (message, { header, size, full, className }) => {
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
                            full={full}
                            className={cn(
                                "mb-4",
                                size === "large" ? "mt-3" : "mt-1"
                            )}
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
                    <h2 className="font-display text-name text-content">
                        New patch notes
                    </h2>
                    <PatchNoteEditor
                        submitLabel="Publish"
                        onCancel={() => setWriting(false)}
                        onSaveDraft={async (note) => {
                            await save.mutateAsync({ note });
                            setWriting(false);
                        }}
                        onSubmit={async (note) => {
                            await onPost(note);
                            setWriting(false);
                        }}
                    />
                </section>
            )}

            {detail.canPost && <PatchNoteDrafts />}

            {chapters.length === 0 ? (
                <EmptyNote>No patch notes yet.</EmptyNote>
            ) : (
                <div className="mt-3 flex flex-col gap-12 lg:mt-6 lg:gap-16">
                    {chapters.slice(0, shown).map((chapter, i) => (
                        <ReleaseChapter
                            key={chapter.major.id}
                            chapter={chapter}
                            newest={i === 0}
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
