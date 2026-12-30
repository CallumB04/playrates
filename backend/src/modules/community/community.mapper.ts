import type { PatchNote, ReactionState } from "@playrates/shared";
import { isThreadTopic, toExcerpt } from "@playrates/shared";
import type {
  CommunityAuthor,
  CommunityMessage,
  LatestReply,
  MemberReply,
  TalkedAboutGame,
  RichTextDoc,
  ThreadCard,
  ThreadSubject,
} from "@playrates/shared";
import { toAccent } from "../profiles/profiles.mapper.js";
import type {
  LatestReplyRow,
  MemberReplyRow,
  MessageCardRow,
  TalkedAboutGameRow,
  ThreadCardRow,
} from "./community.repository.js";

/** Three lines of a profile at its widest. */
const REPLY_EXCERPT_MAX = 480;

const toAuthor = (
  id: string | null,
  row: {
    author_username: string | null;
    author_first_name: string | null;
    author_avatar_url: string | null;
    author_accent: string | null;
  },
): CommunityAuthor | null =>
  id && row.author_username
    ? {
        id,
        username: row.author_username,
        avatarUrl: row.author_avatar_url,
        accent: toAccent(row.author_accent),
      }
    : null;

const toSubject = (row: ThreadCardRow): ThreadSubject =>
  row.subject_kind === "topic" && row.topic
    ? // One stored under a topic since retired is a general thread.
      { kind: "topic", topic: isThreadTopic(row.topic) ? row.topic : "general" }
    : row.subject_kind === "game" && row.game_id !== null
      ? {
          kind: "game",
          game: {
            id: row.game_id,
            title: row.game_title ?? "Unknown game",
            slug: row.game_slug ?? "",
            coverUrl: row.game_cover_url,
            artworkUrl: row.game_banner_url ?? row.game_cover_url,
            hasSexualContent: row.game_has_sexual_content,
          },
        }
      : { kind: "patch_notes" };

const NOBODY: ReadonlySet<string> = new Set();

/** `without` are the usernames the viewer never sees: the row names its
 *  faces without saying whose id is whose. */
export const toThreadCard = (
  row: ThreadCardRow,
  without: ReadonlySet<string> = NOBODY,
): ThreadCard => {
  const faces = row.contributors ?? [];
  const shown = faces.filter((c) => !without.has(c.username));
  return {
    id: row.id,
    title: row.title,
    subject: toSubject(row),
    author: toAuthor(row.author_id, row),
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
    messageCount: Number(row.message_count ?? 0),
    // Or the face left out would come back as a "+1".
    contributorCount:
      Number(row.contributor_count ?? 0) - (faces.length - shown.length),
    contributors: shown.map((c) => ({
      username: c.username,
      avatarUrl: c.avatar_url,
      accent: toAccent(c.accent),
    })),
    recentMessageCount: Number(row.recent_message_count ?? 0),
  };
};

export const toTalkedAboutGame = (
  row: TalkedAboutGameRow,
): TalkedAboutGame => ({
  game: { id: row.game_id, title: row.title, coverUrl: row.cover_url },
  recentMessageCount: Number(row.recent_message_count),
});

export const toLatestReply = (row: LatestReplyRow): LatestReply => ({
  id: row.id,
  threadId: row.thread_id,
  threadTitle: row.thread_title,
  // Quoted where nobody chose to open it, so its spoilers stay covered.
  excerpt: row.body
    ? toExcerpt(row.body as RichTextDoc, 140, { hideSpoilers: true })
    : "",
  author: toAuthor(row.author_id, row),
  createdAt: row.created_at,
});

export const toMemberReply = (
  row: MemberReplyRow,
  thread: ThreadCard,
): MemberReply => ({
  id: row.id,
  thread,
  isOpening: row.is_opening,
  excerpt: row.body
    ? toExcerpt(row.body as RichTextDoc, REPLY_EXCERPT_MAX, {
        hideSpoilers: true,
      })
    : "",
  createdAt: row.created_at,
});

/** Who is looking, and at what, which is everything a permission needs. */
export interface MessageViewer {
  viewerId: string | undefined;
  isAdmin: boolean;
  isPatchNotes: boolean;
  /** Each message's reactions as this viewer sees them. */
  reactions: (id: number, voteCount: number) => ReactionState;
}

/* The opening message is what the thread says, so nobody edits it, and it
   goes only with the thread. The exception is patch notes, where every entry
   is the admin's to correct. */
export const canEditMessage = (
  row: Pick<MessageCardRow, "author_id" | "is_opening" | "deleted_at">,
  viewer: Pick<MessageViewer, "viewerId" | "isAdmin" | "isPatchNotes">,
): boolean => {
  if (row.deleted_at || !viewer.viewerId) return false;
  if (viewer.isPatchNotes) return viewer.isAdmin;
  return !row.is_opening && row.author_id === viewer.viewerId;
};

/* An opening message goes only with its thread, except in the patch notes:
   that thread is never deleted, and each entry in it, the first included, is
   the admin's to take down. */
export const canDeleteMessage = (
  row: Pick<MessageCardRow, "author_id" | "is_opening" | "deleted_at">,
  viewer: Pick<MessageViewer, "viewerId" | "isAdmin" | "isPatchNotes">,
): boolean => {
  if (row.deleted_at || !viewer.viewerId) return false;
  if (row.is_opening) return viewer.isPatchNotes && viewer.isAdmin;
  return viewer.isAdmin || row.author_id === viewer.viewerId;
};

export const toMessage = (
  row: MessageCardRow,
  viewer: MessageViewer,
  replies: CommunityMessage[] = [],
): CommunityMessage => ({
  id: row.id,
  threadId: row.thread_id,
  parentId: row.parent_id,
  author: row.deleted_at ? null : toAuthor(row.author_id, row),
  body: row.deleted_at ? null : (row.body as RichTextDoc),
  patchNote: row.deleted_at
    ? null
    : ((row.patch_note as PatchNote | null | undefined) ?? null),
  isOpening: row.is_opening,
  deleted: row.deleted_at !== null,
  createdAt: row.created_at,
  editedAt: row.edited_at,
  ...viewer.reactions(row.id, Number(row.vote_count ?? 0)),
  canEdit: canEditMessage(row, viewer),
  canDelete: canDeleteMessage(row, viewer),
  replies,
});

/**
 * Rows, oldest first, into top-level messages with their replies beneath.
 * A deleted reply is dropped. A deleted top-level message stays only while
 * something under it is still standing, so the answers keep their question.
 */
export const buildMessageTree = (
  rows: MessageCardRow[],
  viewer: MessageViewer,
): CommunityMessage[] => {
  const byCreated = [...rows].sort(
    (a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id,
  );

  const repliesByParent = new Map<number, CommunityMessage[]>();
  for (const row of byCreated) {
    if (row.parent_id === null || row.deleted_at) continue;
    const list = repliesByParent.get(row.parent_id) ?? [];
    list.push(toMessage(row, viewer));
    repliesByParent.set(row.parent_id, list);
  }

  return byCreated.flatMap((row) => {
    if (row.parent_id !== null) return [];
    const replies = repliesByParent.get(row.id) ?? [];
    if (row.deleted_at && replies.length === 0) return [];
    return [toMessage(row, viewer, replies)];
  });
};
