import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
    Ellipsis,
    Flag,
    MessageSquareReply,
    Pencil,
    Trash2,
    UserX,
} from "lucide-react";
import type {
    CommunityMessage,
    PatchNote,
    RichTextDoc,
    ReactionKey,
} from "@playrates/shared";
import ProfilePicture from "../ProfilePicture";
import ReactionBar from "../ui/ReactionBar";
import Button from "../ui/Button";
import Popup from "../ui/Popup";
import { whyCannotVote } from "../../lib/voting";
import { relativeTime } from "../../lib/format";
import { cn } from "../../lib/cn";
import RichTextView from "./RichTextView";
import MessageComposer from "./MessageComposer";
import PatchNoteView from "./patchNotes/PatchNoteView";
import PatchNoteEditor from "./patchNotes/PatchNoteEditor";

export interface MessageActions {
    onVote: (message: CommunityMessage, reaction: ReactionKey) => unknown;
    onReply?: (message: CommunityMessage) => void;
    onSaveEdit: (
        message: CommunityMessage,
        body: RichTextDoc
    ) => Promise<unknown>;
    /** Where a message is a release written as a list of changes. */
    onSavePatchNote?: (
        message: CommunityMessage,
        note: PatchNote
    ) => Promise<unknown>;
    onDelete: (message: CommunityMessage) => void;
    /** Left out where there is nothing to report, like patch notes. */
    onReport?: (message: CommunityMessage) => void;
}

interface MessageItemProps {
    message: CommunityMessage;
    viewerId: string | undefined;
    actions: MessageActions;
    /** A label beside the author: "Original author", say. */
    badge?: ReactNode;
    /** In place of the author line. A patch notes entry is headed by its
     *  release, which then carries the title the body would. */
    header?: ReactNode;
    /** In place of a release's changes as they're usually drawn. */
    noteView?: ReactNode;
    /** Extra controls in the action row, like deleting the whole thread. */
    extraActions?: ReactNode;
    /** The message a link landed on, lit so the eye finds it. */
    highlighted?: boolean;
    /** Off where a message is kept up to date on purpose, like patch notes. */
    showEdited?: boolean;
    /** Clickable addresses in the body. See RichTextView. */
    linkify?: boolean;
    className?: string;
    /** What comes beneath: the replies, or a composer answering this. */
    children?: ReactNode;
    /** From sm, sits the body under the name rather than the avatar, so a
     *  line can run down from the avatar beside it. */
    threaded?: boolean;
    /** Draws that line, for the replies (`reply-thread`) to join. */
    connected?: boolean;
}

export const ActionButton = ({
    onClick,
    icon,
    children,
    tone = "default",
    label,
}: {
    onClick: () => void;
    icon: ReactNode;
    children: ReactNode;
    tone?: "default" | "danger";
    /** Its name aloud, where the word alone repeats down the thread. */
    label?: string;
}) => (
    <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={label}
        onClick={onClick}
        className={cn(
            "min-h-11 px-2.5 sm:min-h-8",
            tone === "danger" && "hover:text-danger"
        )}
    >
        {icon}
        {children}
    </Button>
);

/**
 * One message with everything you can do to it laid out beside it. No menu
 * behind a hover: on a phone there is no hover to find it with.
 */
const MessageItem = ({
    message,
    viewerId,
    actions,
    badge,
    header,
    noteView,
    extraActions,
    highlighted = false,
    showEdited = true,
    threaded = false,
    connected = false,
    linkify = false,
    className,
    children,
}: MessageItemProps) => {
    const [editing, setEditing] = useState(false);
    const [moreOpen, setMoreOpen] = useState(false);
    const author = message.author;
    const secondary: {
        label: string;
        icon: ReactNode;
        onClick: () => void;
        tone?: "danger";
    }[] = [
        ...(message.canEdit
            ? [
                  {
                      label: "Edit",
                      icon: <Pencil size={14} aria-hidden />,
                      onClick: () => setEditing(true),
                  },
              ]
            : []),
        ...(message.canDelete
            ? [
                  {
                      label: "Delete",
                      icon: <Trash2 size={14} aria-hidden />,
                      onClick: () => actions.onDelete(message),
                      tone: "danger" as const,
                  },
              ]
            : []),
        ...(actions.onReport && viewerId && author && author.id !== viewerId
            ? [
                  {
                      label: "Report",
                      icon: <Flag size={14} aria-hidden />,
                      onClick: () => actions.onReport?.(message),
                  },
              ]
            : []),
    ];

    if (message.deleted) {
        return (
            <div className={className}>
                <p className="rounded-md border border-dashed border-strong px-3 py-2.5 text-body-sm text-content-muted italic">
                    This message was deleted.
                </p>
                {children}
            </div>
        );
    }

    return (
        <article
            id={`message-${message.id}`}
            className={cn(
                "scroll-mt-24",
                highlighted &&
                    "rounded-xs outline-2 outline-offset-4 outline-brand/50",
                className
            )}
        >
            {header ?? (
                <header className="flex items-center gap-2.5">
                    {author ? (
                        <ProfilePicture
                            variant="nav"
                            file={author.avatarUrl ?? ""}
                            username={author.username}
                            accent={author.accent}
                            link
                        />
                    ) : (
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-sunken text-content-muted">
                            <UserX size={16} aria-hidden />
                        </span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        {author ? (
                            <Link
                                to={`/user/${author.username}`}
                                className="truncate text-body-sm font-semibold text-content hover:text-brand-text"
                            >
                                {author.username}
                            </Link>
                        ) : (
                            <span className="text-body-sm font-semibold text-content-muted">
                                Deleted account
                            </span>
                        )}
                        {badge}
                        <span className="text-label-sm text-content-muted">
                            {relativeTime(message.createdAt)}
                            {showEdited && message.editedAt && " · edited"}
                        </span>
                    </span>
                </header>
            )}

            <div className={cn("relative", threaded && "sm:pl-[46px]")}>
                {connected && (
                    <span
                        aria-hidden
                        className="pointer-events-none absolute top-1 bottom-0 left-[17px] hidden w-0.5 bg-strong sm:block"
                    />
                )}

                {editing && message.patchNote && actions.onSavePatchNote ? (
                    <div className="mt-3">
                        <PatchNoteEditor
                            initial={message.patchNote}
                            submitLabel="Save"
                            onCancel={() => setEditing(false)}
                            onSubmit={async (note) => {
                                await actions.onSavePatchNote?.(message, note);
                                setEditing(false);
                            }}
                        />
                    </div>
                ) : message.patchNote && !editing ? (
                    (noteView ?? (
                        <PatchNoteView
                            note={message.patchNote}
                            showTitle={!header}
                            className="mt-3"
                        />
                    ))
                ) : editing && message.body ? (
                    <div className="mt-3">
                        <MessageComposer
                            initial={message.body}
                            label="Edit your message"
                            submitLabel="Save"
                            autoFocus
                            onCancel={() => setEditing(false)}
                            onSubmit={async (body) => {
                                await actions.onSaveEdit(message, body);
                                setEditing(false);
                            }}
                        />
                    </div>
                ) : (
                    message.body && (
                        <RichTextView
                            doc={message.body}
                            className="mt-2.5"
                            linkify={linkify}
                        />
                    )
                )}

                {!editing && (
                    <div className="mt-2 -ml-1 flex flex-wrap items-center gap-1">
                        <ReactionBar
                            voteCount={message.voteCount}
                            myReaction={message.myReaction}
                            reactions={message.reactions}
                            noun="message"
                            by={author?.username}
                            disabledReason={whyCannotVote(
                                viewerId,
                                author?.id,
                                "message"
                            )}
                            onReact={(reaction) =>
                                actions.onVote(message, reaction)
                            }
                            className="mr-1"
                        />
                        {actions.onReply && (
                            <ActionButton
                                onClick={() => actions.onReply?.(message)}
                                label={
                                    author
                                        ? `Reply to ${author.username}`
                                        : undefined
                                }
                                icon={
                                    <MessageSquareReply size={14} aria-hidden />
                                }
                            >
                                Reply
                            </ActionButton>
                        )}
                        {/* Beside Reply from sm; on a phone they wrapped
                            each message's row onto a second line, so they
                            wait behind "…" in a sheet. */}
                        {secondary.length > 0 && (
                            <>
                                <span className="hidden sm:contents">
                                    {secondary.map((action) => (
                                        <ActionButton
                                            key={action.label}
                                            tone={action.tone}
                                            onClick={action.onClick}
                                            icon={action.icon}
                                        >
                                            {action.label}
                                        </ActionButton>
                                    ))}
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    aria-label="More actions"
                                    aria-haspopup="dialog"
                                    onClick={() => setMoreOpen(true)}
                                    className="min-h-11 min-w-11 px-2.5 sm:hidden"
                                >
                                    <Ellipsis size={16} aria-hidden />
                                </Button>
                            </>
                        )}
                        {extraActions}
                    </div>
                )}

                {children}
            </div>
            {moreOpen && (
                <Popup
                    onClose={() => setMoreOpen(false)}
                    titleId={`message-${message.id}-actions`}
                    width="w-full sm:max-w-xs"
                    title="Message"
                >
                    <div className="flex flex-col gap-1">
                        {secondary.map((action) => (
                            <Button
                                key={action.label}
                                variant="ghost"
                                size="touch"
                                onClick={() => {
                                    setMoreOpen(false);
                                    action.onClick();
                                }}
                                className={cn(
                                    "w-full justify-start",
                                    action.tone === "danger" && "text-danger"
                                )}
                            >
                                {action.icon}
                                {action.label}
                            </Button>
                        ))}
                    </div>
                </Popup>
            )}
        </article>
    );
};

export default MessageItem;
