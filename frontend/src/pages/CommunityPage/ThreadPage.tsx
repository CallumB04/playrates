import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import type {
    CommunityMessage,
    RichTextDoc,
    ThreadDetail,
} from "@playrates/shared";
import { isNotFound } from "../../api/client";
import { memberMessage } from "../../lib/errorMessage";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { useNotify } from "../../contexts/NotificationContext";
import {
    useCommunityMutations,
    useFollowThread,
    useThreadParts,
} from "../../hooks/queries/useCommunity";
import { threadTrail, toPlainText } from "@playrates/shared";
import { usePageMeta } from "../../hooks/usePageMeta";
import Breadcrumbs from "../../components/ui/Breadcrumbs";
import Toggle from "../../components/ui/Toggle";
import Button from "../../components/ui/Button";
import { cardClass } from "../../components/ui/cardClass";
import ConfirmPopup from "../../components/ui/ConfirmPopup";
import ReportDialog from "../../components/ReportDialog";
import LoadFailed from "../../components/ui/LoadFailed";
import EmptyPlate, { EmptyNote } from "../../components/ui/EmptyPlate";
import { TextSkeleton } from "../../components/ui/Skeleton";
import GameCover from "../../components/game/GameCover";
import PageBackdrop, {
    BrandBackdrop,
    TALL_BACKDROP_OFFSET,
} from "../../components/layout/PageBackdrop";
import { categoryPath, subjectLabel } from "../../components/community/paths";
import { subjectArt } from "../../components/community/subjectArt";
import MessageItem, {
    type MessageActions,
} from "../../components/community/MessageItem";
import MoreReplies from "../../components/community/MoreReplies";
import MessageComposer from "../../components/community/MessageComposer";
import PatchNotesThread from "../../components/community/patchNotes/PatchNotesThread";
import { cn } from "../../lib/cn";
import { hasMessage } from "../../lib/threadParts";
import { replyParentId } from "../../components/community/replyTarget";
import {
    formatCount,
    formatMessageCount,
    plural,
    relativeTime,
} from "../../lib/format";

type Pending =
    { kind: "message"; message: CommunityMessage } | { kind: "thread" };

interface ReplyTarget {
    parentId: number;
    to: string | null;
}

/** On the replies of whoever started the thread. Not on the opening
 *  message, where it would say the obvious. */
const OriginalAuthorBadge = () => (
    <span className="rounded-xs bg-brand-subtle px-1.5 py-px text-stamp font-semibold tracking-wider text-brand-text uppercase">
        Original author
    </span>
);

/** On for anyone who posts here; off stays off. */
const FollowToggle = ({
    threadId,
    following,
}: {
    threadId: number;
    following: boolean;
}) => {
    const follow = useFollowThread(threadId);
    return (
        <Toggle
            checked={following}
            onChange={(next) => follow.mutate(next)}
            label="Follow this thread"
            className="text-body-sm text-content-secondary"
        />
    );
};

const ThreadPage = () => {
    const { threadId } = useParams();
    const id = Number(threadId);
    const navigate = useNavigate();
    const notify = useNotify();
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const mutations = useCommunityMutations();

    const { hash, key } = useLocation();
    const linked = /^#message-(\d+)$/.exec(hash)?.[1];
    // A message just posted past the part that's loaded: gone to like a link.
    const [posted, setPosted] = useState<{ id: number; key: string } | null>(
        null
    );
    const target =
        posted?.key === key
            ? { id: posted.id, visit: `${key}/${posted.id}` }
            : linked
              ? { id: Number(linked), visit: key }
              : null;
    // Once per visit: new data later (a reaction, a reply) leaves the page be.
    const [landed, setLanded] = useState<{ id: number; visit: string } | null>(
        null
    );
    const landedOn = landed?.id ?? null;

    // Where in the thread it was opened. A link to its last message starts
    // there, not with everything before it.
    const [around, setAround] = useState<number | null>(target?.id ?? null);
    const thread = useThreadParts(id, around);
    const { data, isLoading, isFetching, error, refetch } = thread;
    if (
        target &&
        data &&
        !thread.isPlaceholderData &&
        landed?.visit !== target.visit &&
        around !== target.id &&
        !hasMessage(data, target.id)
    ) {
        setAround(target.id);
    }

    const opening = data?.messages.find((m) => m.isOpening)?.body;
    usePageMeta({
        title: data?.thread.title,
        description: opening
            ? toPlainText(opening, { hideSpoilers: true })
            : null,
        noindex:
            data?.thread.subject.kind === "game" &&
            data.thread.subject.game.hasSexualContent,
    });

    const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
    // Reply on the opening message: the composer at the foot says to whom.
    const [answering, setAnswering] = useState<string | null>(null);
    const [pending, setPending] = useState<Pending | null>(null);
    const [reporting, setReporting] = useState<{
        targetType: "thread" | "message";
        targetId: number;
    } | null>(null);
    const composerRef = useRef<HTMLDivElement>(null);
    // Replies loading above it would push the composer away as they write.
    const [composing, setComposing] = useState(false);

    /* A link to one message lands before the thread has loaded, so the
       browser has nothing to scroll to; this does it once it has. */
    const targetId = target?.id;
    const visit = target?.visit;
    useEffect(() => {
        if (!targetId || !visit || !data || landed?.visit === visit) return;
        const element = document.getElementById(`message-${targetId}`);
        if (!element) return;
        // Centred, a patch-notes entry taller than the screen lands halfway
        // down; a long one is brought to its start instead.
        const tall = element.offsetHeight > window.innerHeight * 0.6;
        element.scrollIntoView({
            block: tall ? "start" : "center",
            behavior: "smooth",
        });
        setLanded({ id: targetId, visit });
    }, [targetId, visit, landed, data]);

    /* Earlier replies go in above what's being read, which stays where it
       was on the screen. */
    const listRef = useRef<HTMLDivElement>(null);
    const heldAt = useRef<{ element: Element; top: number } | null>(null);
    useLayoutEffect(() => {
        const held = heldAt.current;
        if (!held || thread.isFetchingPreviousPage) return;
        heldAt.current = null;
        const moved = held.element.getBoundingClientRect().top - held.top;
        if (moved) window.scrollBy({ top: moved, behavior: "instant" });
    }, [data, thread.isFetchingPreviousPage]);

    // Where the keyboard goes on from after "Show more replies".
    const [focusOn, setFocusOn] = useState<number | null>(null);
    useEffect(() => {
        if (focusOn === null) return;
        const element = document.getElementById(`message-${focusOn}`);
        if (!element) return;
        element.tabIndex = -1;
        element.focus({ preventScroll: true });
        setFocusOn(null);
    }, [focusOn, data]);

    /** The first message that wasn't there before, by a press. */
    const goToNew = (now: ThreadDetail | undefined) => {
        const fresh = now?.messages.find(
            (m) => !m.deleted && data && !hasMessage(data, m.id)
        );
        if (fresh) setFocusOn(fresh.id);
    };
    const showMore = async () => {
        if (thread.isFetchingNextPage) return;
        goToNew((await thread.fetchNextPage()).data);
    };
    const showEarlier = async () => {
        if (thread.isFetchingPreviousPage) return;
        const element = listRef.current?.querySelector("[id^='message-']");
        if (element)
            heldAt.current = {
                element,
                top: element.getBoundingClientRect().top,
            };
        const { data: now, hasPreviousPage } = await thread.fetchPreviousPage();
        // The button has gone, and the focus on it.
        if (!hasPreviousPage) goToNew(now);
    };

    if (isLoading) return <TextSkeleton lines={8} />;
    if (!data && error && !isNotFound(error)) {
        return (
            <LoadFailed
                title="This thread didn’t load"
                onRetry={() => void refetch()}
                retrying={isFetching}
            />
        );
    }
    if (!data || isNotFound(error)) {
        return (
            <EmptyPlate
                title="Thread not found"
                body="It may have been removed, or the link is out of date."
                action={
                    <Link to="/community" className="text-brand-text">
                        Back to the community
                    </Link>
                }
            />
        );
    }

    const replies = data.messages.filter((m) => !m.isOpening);
    const isPatchNotes = data.thread.subject.kind === "patch_notes";
    const creatorId = data.thread.author?.id;
    const badgeFor = (message: CommunityMessage) =>
        !message.isOpening && creatorId && message.author?.id === creatorId ? (
            <OriginalAuthorBadge />
        ) : undefined;

    const actions: MessageActions = {
        onVote: (message, reaction) =>
            user
                ? mutations.vote.mutateAsync({
                      messageId: message.id,
                      reaction,
                  })
                : openSignup(),
        onReply: isPatchNotes
            ? undefined
            : (message) => {
                  if (!user) return openSignup();
                  const parentId = replyParentId(message);
                  if (parentId === null) {
                      setReplyTo(null);
                      setAnswering(message.author?.username ?? null);
                      setComposing(true);
                      composerRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "center",
                      });
                      composerRef.current
                          ?.querySelector<HTMLElement>(
                              "[contenteditable='true'], textarea"
                          )
                          ?.focus({ preventScroll: true });
                      return;
                  }
                  setReplyTo({
                      parentId,
                      to: message.author?.username ?? null,
                  });
              },
        onSaveEdit: (message, body) =>
            mutations.edit.mutateAsync({ messageId: message.id, body }),
        onSavePatchNote: (message, note) =>
            mutations.editPatchNote.mutateAsync({
                messageId: message.id,
                note,
            }),
        onDelete: (message) => setPending({ kind: "message", message }),
        // The opening message is the thread: reporting it reports the thread.
        onReport: isPatchNotes
            ? undefined
            : (message) =>
                  setReporting(
                      message.isOpening
                          ? { targetType: "thread", targetId: id }
                          : { targetType: "message", targetId: message.id }
                  ),
    };

    const post = async (body: RichTextDoc, parentId?: number) => {
        const message = await mutations.post.mutateAsync({
            threadId: id,
            input: { body, parentId: parentId ?? null },
        });
        if (!parentId && thread.hasNextPage) setPosted({ id: message.id, key });
        void thread.freshen();
    };

    const confirmDelete = async () => {
        if (!pending) return;
        try {
            if (pending.kind === "thread") {
                await mutations.removeThread.mutateAsync(id);
                notify("Thread deleted", "success");
                navigate("/community", { replace: true });
            } else {
                await mutations.remove.mutateAsync(pending.message.id);
                void thread.freshen();
            }
            setPending(null);
        } catch (error) {
            notify(memberMessage(error, "That didn’t delete"), "error");
        }
    };

    // The game's own picture behind the page, as on the game's.
    const subject = data.thread.subject;
    const art =
        subject.kind === "game" ? (subject.game.artworkUrl ?? null) : null;

    return (
        <div
            className={cn(
                "mx-auto flex w-full max-w-3xl flex-col gap-5",
                // Room for the patch notes' rail of releases beside them.
                isPatchNotes && "lg:max-w-5xl",
                (art || isPatchNotes) && TALL_BACKDROP_OFFSET
            )}
        >
            <Breadcrumbs
                trail={threadTrail(data.thread)}
                className="on-backdrop"
            />

            {isPatchNotes && <BrandBackdrop />}
            {isPatchNotes ? (
                <PatchNotesThread
                    detail={data}
                    viewerId={user?.id}
                    actions={actions}
                    landedOn={landedOn}
                    onPost={(note) => mutations.postPatchNote.mutateAsync(note)}
                />
            ) : (
                <>
                    <PageBackdrop url={art} />
                    <ThreadHeader detail={data} />

                    {data.messages.map((message) =>
                        message.isOpening ? (
                            <MessageItem
                                key={message.id}
                                message={message}
                                highlighted={landedOn === message.id}
                                viewerId={user?.id}
                                actions={actions}
                                className={cardClass()}
                                extraActions={
                                    data.canDeleteThread && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="min-h-11 px-2.5 hover:text-danger sm:min-h-8"
                                            onClick={() =>
                                                setPending({ kind: "thread" })
                                            }
                                        >
                                            <Trash2 size={14} aria-hidden />
                                            Delete thread
                                        </Button>
                                    )
                                }
                            />
                        ) : null
                    )}

                    <section className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                            <h2 className="font-display text-section text-content">
                                {replyCount(data) === 0
                                    ? "Replies"
                                    : `${formatMessageCount(replyCount(data))} ${plural(replyCount(data), "reply", "replies")}`}
                            </h2>
                            {user && (
                                <FollowToggle
                                    threadId={data.thread.id}
                                    following={!!data.following}
                                />
                            )}
                        </div>

                        {replies.length === 0 &&
                        !thread.hasNextPage &&
                        !thread.hasPreviousPage ? (
                            <EmptyNote>Nobody has replied yet.</EmptyNote>
                        ) : (
                            <div
                                ref={listRef}
                                className={cardClass(
                                    "flex flex-col divide-y divide-subtle",
                                    { padding: "none" }
                                )}
                            >
                                {thread.hasPreviousPage && (
                                    <MoreReplies
                                        label="Show earlier replies"
                                        onPress={() => void showEarlier()}
                                        loading={thread.isFetchingPreviousPage}
                                        failed={thread.isFetchPreviousPageError}
                                    />
                                )}
                                {replies.map((message) => (
                                    <MessageItem
                                        key={message.id}
                                        message={message}
                                        highlighted={landedOn === message.id}
                                        badge={badgeFor(message)}
                                        viewerId={user?.id}
                                        actions={actions}
                                        className="p-4 sm:p-5"
                                        threaded
                                        connected={
                                            message.replies.length > 0 ||
                                            replyTo?.parentId === message.id
                                        }
                                    >
                                        {(message.replies.length > 0 ||
                                            replyTo?.parentId ===
                                                message.id) && (
                                            <div className="reply-thread mt-3 flex flex-col gap-4 border-l-2 border-subtle pl-3 sm:border-l-0 sm:pl-0">
                                                {message.replies.map(
                                                    (reply) => (
                                                        <MessageItem
                                                            key={reply.id}
                                                            message={reply}
                                                            highlighted={
                                                                landedOn ===
                                                                reply.id
                                                            }
                                                            badge={badgeFor(
                                                                reply
                                                            )}
                                                            viewerId={user?.id}
                                                            actions={actions}
                                                        />
                                                    )
                                                )}
                                                {replyTo?.parentId ===
                                                    message.id && (
                                                    <MessageComposer
                                                        label="Your reply"
                                                        note={
                                                            replyTo.to
                                                                ? `Replying to ${replyTo.to}`
                                                                : undefined
                                                        }
                                                        submitLabel="Reply"
                                                        autoFocus
                                                        onCancel={() =>
                                                            setReplyTo(null)
                                                        }
                                                        onSubmit={async (
                                                            body
                                                        ) => {
                                                            await post(
                                                                body,
                                                                message.id
                                                            );
                                                            setReplyTo(null);
                                                        }}
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </MessageItem>
                                ))}
                                {thread.hasNextPage && (
                                    <MoreReplies
                                        label="Show more replies"
                                        from={thread.data?.nextAfter}
                                        onReach={
                                            composing ||
                                            thread.isPlaceholderData ||
                                            thread.isFetching
                                                ? undefined
                                                : () =>
                                                      void thread.fetchNextPage()
                                        }
                                        onPress={() => void showMore()}
                                        loading={thread.isFetchingNextPage}
                                        failed={thread.isFetchNextPageError}
                                    />
                                )}
                            </div>
                        )}
                    </section>

                    <div
                        ref={composerRef}
                        className={cardClass()}
                        onFocus={() => setComposing(true)}
                        onBlur={(e) =>
                            setComposing(
                                e.currentTarget.contains(e.relatedTarget)
                            )
                        }
                    >
                        {user ? (
                            <MessageComposer
                                label="Add to the thread"
                                placeholder="Add to the thread…"
                                note={
                                    answering
                                        ? `Replying to ${answering}`
                                        : undefined
                                }
                                submitLabel="Post reply"
                                onSubmit={async (body) => {
                                    await post(body);
                                    setAnswering(null);
                                    setComposing(false);
                                }}
                            />
                        ) : (
                            <div className="flex flex-col items-center gap-3 py-2 text-center sm:flex-row sm:justify-between sm:text-left">
                                <p className="text-body-sm text-content-secondary">
                                    Join PlayRates to take part.
                                </p>
                                <Button
                                    onClick={openSignup}
                                    className="w-full sm:w-auto"
                                >
                                    Join to reply
                                </Button>
                            </div>
                        )}
                    </div>
                </>
            )}

            {reporting && (
                <ReportDialog
                    {...reporting}
                    onClose={() => setReporting(null)}
                />
            )}

            {pending && (
                <ConfirmPopup
                    title={
                        pending.kind === "thread"
                            ? "Delete this thread?"
                            : isPatchNotes
                              ? "Delete these patch notes?"
                              : "Delete this message?"
                    }
                    body={
                        pending.kind === "thread"
                            ? "The thread and every message in it go for good."
                            : isPatchNotes
                              ? "It comes off the patch notes for everyone."
                              : "It will show as deleted, so any replies to it still make sense."
                    }
                    confirmLabel="Delete"
                    isPending={
                        mutations.remove.isPending ||
                        mutations.removeThread.isPending
                    }
                    onConfirm={() => void confirmDelete()}
                    onClose={() => setPending(null)}
                />
            )}
        </div>
    );
};

const replyCount = (detail: ThreadDetail): number =>
    Math.max(0, detail.thread.messageCount - 1);

const ThreadHeader = ({ detail }: { detail: ThreadDetail }) => {
    const { thread } = detail;
    const { subject } = thread;
    const about =
        subject.kind === "game"
            ? `/game/${subject.game.id}`
            : subject.kind === "topic"
              ? categoryPath(subject.topic)
              : null;

    return (
        <header className="flex flex-col gap-3 on-backdrop">
            {about && (
                <Link
                    to={about}
                    className="group inline-flex min-h-11 w-max max-w-full items-center gap-2.5 sm:min-h-0"
                >
                    <GameCover
                        coverUrl={subjectArt(thread).cover}
                        title=""
                        className="aspect-3/4 w-8 shrink-0 overflow-hidden rounded-xs shadow-cover"
                    />
                    <span className="truncate text-label font-medium text-content-secondary group-hover:text-brand-text">
                        {subjectLabel(subject)}
                    </span>
                </Link>
            )}
            <h1 className="font-display text-title text-content">
                {thread.title}
            </h1>
            <p className="text-label text-content-muted">
                Started {relativeTime(thread.createdAt)} by{" "}
                {thread.author ? (
                    <Link
                        to={`/user/${thread.author.username}`}
                        className="text-content-secondary hover:text-brand-text"
                    >
                        {thread.author.username}
                    </Link>
                ) : (
                    "a deleted account"
                )}{" "}
                · {formatCount(thread.contributorCount)}{" "}
                {plural(thread.contributorCount, "person", "people")}
            </p>
        </header>
    );
};

export default ThreadPage;
