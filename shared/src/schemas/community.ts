import { z } from "zod";
import type { ReactionCount, ReactionKey, ReactionState } from "./reactions.js";
import { PaginationSchema } from "./common.js";
import type { ArtTone } from "./game.js";
import type { ProfileAccent } from "./profileAccent.js";
import { RichTextDocSchema, type RichTextDoc } from "./richText.js";
import type { PatchNote } from "./patchNotes.js";

/**
 * What a thread is about: a game, a topic, or the patch notes, which is the
 * one official thread and is never created through the API. A new kind of
 * subject is a new member here and a new column on the table.
 */
export const THREAD_SUBJECT_KINDS = ["game", "patch_notes", "topic"] as const;
export type ThreadSubjectKind = (typeof THREAD_SUBJECT_KINDS)[number];

/** For threads that aren't about one game. A fixed list, each with a page of
 *  its own; the words for them are in communityTopics.ts. */
export const THREAD_TOPICS = ["general", "retro", "lfg"] as const;
export type ThreadTopic = (typeof THREAD_TOPICS)[number];

/** What the community's list can be narrowed to: threads about a game, or
 *  one of the topics. */
export const THREAD_CATEGORIES = ["games", ...THREAD_TOPICS] as const;
export type ThreadCategory = (typeof THREAD_CATEGORIES)[number];

/* Parents was a topic for a few days in December 2026, and a tab open since
   then can still send it. */
const fromRetired = (topic: unknown) =>
  topic === "parents" ? "general" : topic;

export const ThreadSubjectInputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("game"), gameId: z.number().int().positive() }),
  z
    .object({
      kind: z.literal("topic"),
      topic: z.preprocess(fromRetired, z.enum(THREAD_TOPICS)),
    })
    .strict(),
]);

export const ThreadTitleSchema = z
  .string()
  .trim()
  .min(3, "A title needs at least 3 characters")
  .max(120, "A title must be at most 120 characters");

export const CreateThreadInputSchema = z
  .object({
    subject: ThreadSubjectInputSchema,
    title: ThreadTitleSchema,
    body: RichTextDocSchema,
  })
  .strict();
export type CreateThreadInput = z.infer<typeof CreateThreadInputSchema>;

export const CreateMessageInputSchema = z
  .object({
    body: RichTextDocSchema,
    /** The message being answered. A reply to a reply lands under the same
     *  parent, since replies nest one level deep. */
    parentId: z.number().int().positive().nullish(),
  })
  .strict();
export type CreateMessageInput = z.infer<typeof CreateMessageInputSchema>;

export const UpdateMessageInputSchema = z
  .object({ body: RichTextDocSchema })
  .strict();
export type UpdateMessageInput = z.infer<typeof UpdateMessageInputSchema>;

export const THREAD_SORTS = ["active", "new"] as const;
export type ThreadSort = (typeof THREAD_SORTS)[number];

export const ThreadListQuerySchema = PaginationSchema.extend({
  gameId: z.coerce.number().int().positive().optional(),
  topic: z.preprocess(fromRetired, z.enum(THREAD_CATEGORIES).optional()),
  /** A username: only threads they have started or replied to. */
  participant: z.string().trim().min(1).max(24).optional(),
  /** Matched against titles, the game, and every standing message. */
  q: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(THREAD_SORTS).default("active"),
});
export type ThreadListQuery = z.infer<typeof ThreadListQuerySchema>;

/** A username, and which page of what they've said. */
export const MemberReplyQuerySchema = PaginationSchema.extend({
  username: z.string().trim().min(1).max(24),
});
export type MemberReplyQuery = z.infer<typeof MemberReplyQuerySchema>;

export const ThreadIdParamSchema = z.object({
  threadId: z.coerce.number().int().positive(),
});

/**
 * Part of a thread. Without a `limit` the answer is the whole thread, which
 * is what tabs from before December 2026 ask for. The others name a message:
 * what comes after it, what comes before it, or the part it's in.
 */
export const ThreadPageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  after: z.coerce.number().int().positive().optional(),
  before: z.coerce.number().int().positive().optional(),
  around: z.coerce.number().int().positive().optional(),
});
export type ThreadPageQuery = z.infer<typeof ThreadPageQuerySchema>;

export const MessageIdParamSchema = z.object({
  messageId: z.coerce.number().int().positive(),
});

/** Trending counts messages over this many days, everywhere it is shown. */
export const TRENDING_WINDOW_DAYS = 14;

/** Pictures are compressed in the browser to these terms, as avatars are. */
export const COMMUNITY_IMAGE_MIME = "image/webp";
export const COMMUNITY_IMAGE_MAX_BYTES = 1024 * 1024;
export const COMMUNITY_IMAGE_MAX_EDGE = 1600;

export interface CommunityAuthor {
  id: string;
  username: string;
  avatarUrl: string | null;
  accent: ProfileAccent;
}

export interface ThreadContributor {
  username: string;
  avatarUrl: string | null;
  accent: ProfileAccent;
}

export type ThreadSubject =
  | {
      kind: "game";
      game: {
        id: number;
        title: string;
        slug: string;
        coverUrl: string | null;
        /** Wide art for a card's backdrop, the cover where it has none.
         *  Absent from an API older than it. */
        artworkUrl?: string | null;
        /** Whether that art is dark or light. On trending threads, once
         *  it's been read. */
        artTone?: ArtTone;
        /** Rated for adults, so its wide art may not suit everyone who's
         *  shown it unasked. On trending threads only. */
        mature?: boolean;
        /** Its page asks search engines not to list it, as the game's does. */
        hasSexualContent: boolean;
      };
    }
  | { kind: "topic"; topic: ThreadTopic }
  | { kind: "patch_notes" };

export interface ThreadCard {
  id: number;
  title: string;
  subject: ThreadSubject;
  /** Null once the account that opened it is gone. */
  author: CommunityAuthor | null;
  createdAt: string;
  lastActivityAt: string;
  messageCount: number;
  contributorCount: number;
  /** The most recent few to post, newest first. */
  contributors: ThreadContributor[];
  /** Messages in the trending window. */
  recentMessageCount: number;
  /** How its opening message starts, spoilers hidden. On the lists of
   *  threads only, and absent from an API older than it. */
  excerpt?: string;
}

export interface TrendingThread extends ThreadCard {
  rank: number;
  /** Messages per day across the trending window, oldest first. */
  activity: number[];
}

export interface CommunityMessage {
  id: number;
  threadId: number;
  parentId: number | null;
  author: CommunityAuthor | null;
  /** Null once deleted; the message keeps its place for the replies under it. */
  body: RichTextDoc | null;
  /** A patch notes entry's changes, which the page shows in place of the
   *  body. Null on anything else, and on entries from before them. */
  patchNote: PatchNote | null;
  isOpening: boolean;
  deleted: boolean;
  createdAt: string;
  editedAt: string | null;
  voteCount: number;
  votedByViewer: boolean;
  myReaction: ReactionKey | null;
  reactions: ReactionCount[];
  canEdit: boolean;
  canDelete: boolean;
  /** Only top-level messages carry replies. */
  replies: CommunityMessage[];
}

export interface ThreadDetail {
  thread: ThreadCard;
  /** Top-level messages, oldest first, the opening message among them. Part
   *  of a thread has the opening message too, wherever the part is from. */
  messages: CommunityMessage[];
  /** Whether the viewer can add a message. False on patch notes for anyone
   *  who is not an admin; true when signed out, where posting asks for one. */
  canPost: boolean;
  canDeleteThread: boolean;
  /** Whether the viewer follows it. Absent from an API older than it. */
  following?: boolean;
  /** Ask for what's `after` this for the next part, or `before` it for the
   *  one above. Null at either end, absent from a whole thread. */
  nextAfter?: number | null;
  previousBefore?: number | null;
}

export const FollowThreadSchema = z.object({ following: z.boolean() }).strict();

export interface PatchNotesSummary {
  thread: ThreadCard;
  /** The newest entry, named by its first heading. */
  latest: { title: string | null; createdAt: string } | null;
}

/** A game people are talking about: messages in its threads over the
 *  trending window. */
export interface TalkedAboutGame {
  game: { id: number; title: string; coverUrl: string | null };
  recentMessageCount: number;
}

/** One of the newest replies anywhere in the community. */
export interface LatestReply {
  id: number;
  threadId: number;
  threadTitle: string;
  /** The start of the reply, as plain text. */
  excerpt: string;
  author: CommunityAuthor | null;
  createdAt: string;
}

/** One thing somebody has said, for their profile. */
export interface MemberReply {
  id: number;
  thread: ThreadCard;
  /** It opened the thread, rather than answering it. */
  isOpening: boolean;
  /** The start of it, as plain text with spoilers hidden. Empty where it's
   *  only a picture. */
  excerpt: string;
  createdAt: string;
}

export type VoteResult = ReactionState;
