import type {
  ThreadCategory,
  ThreadSort,
  ThreadTopic,
} from "@playrates/shared";
import { allPages } from "../../lib/allPages.js";
import type { Db } from "../../config/supabase.js";
import type {
  CommunityMessageRow,
  CommunityThreadRow,
} from "../../types/database.types.js";
import type { ReactionRepo } from "../../lib/reactions.js";
import { createReactionRepo } from "../reactions/reactions.repository.js";

/** A row of the community_thread_cards view. */
export interface ThreadCardRow extends CommunityThreadRow {
  game_title: string | null;
  game_slug: string | null;
  game_cover_url: string | null;
  game_banner_url: string | null;
  game_has_sexual_content: boolean;
  author_username: string | null;
  author_first_name: string | null;
  author_avatar_url: string | null;
  author_accent: string | null;
  message_count: number;
  contributor_count: number;
  recent_message_count: number;
  contributors: {
    username: string;
    avatar_url: string | null;
    accent: string | null;
  }[];
}

/** A row of the community_message_cards view. */
export interface MessageCardRow extends CommunityMessageRow {
  author_username: string | null;
  author_first_name: string | null;
  author_avatar_url: string | null;
  author_accent: string | null;
  vote_count: number;
}

/** A row of community_trending_games. */
export interface TalkedAboutGameRow {
  game_id: number;
  title: string;
  cover_url: string | null;
  recent_message_count: number;
}

/** A row of community_latest_replies. */
export interface LatestReplyRow {
  id: number;
  thread_id: number;
  thread_title: string;
  body: unknown;
  created_at: string;
  author_id: string | null;
  author_username: string | null;
  author_first_name: string | null;
  author_avatar_url: string | null;
  author_accent: string | null;
}

/** Something a member has said, without the thread it's in. */
export type MemberReplyRow = Pick<
  CommunityMessageRow,
  "id" | "thread_id" | "body" | "is_opening" | "created_at"
>;

export interface ListMemberRepliesOptions {
  authorId: string;
  /** Whose threads the viewer doesn't see. */
  hidden: Set<string>;
  showSexualContent: boolean;
  from: number;
  to: number;
}

/** Where a message sits in its thread. */
export type MessagePlace = Pick<MessageCardRow, "id" | "created_at">;

export interface ListThreadsOptions {
  gameId?: number;
  /** Threads about any one game, or about this topic. */
  topic?: ThreadCategory;
  /** Only threads this user has a standing message in. */
  participantId?: string;
  /** Only threads whose title, game or a standing message contains this. */
  search?: string;
  sort: ThreadSort;
  from: number;
  to: number;
  showSexualContent: boolean;
}

export interface CommunityRepository {
  /** Every thread but the patch notes, which have a place of their own. */
  listThreads(
    options: ListThreadsOptions,
  ): Promise<{ rows: ThreadCardRow[]; total: number }>;
  /** Most messages in the trending window first. Threads with none in it
   *  are not trending, however busy they once were. */
  listTrending(
    limit: number,
    showSexualContent: boolean,
  ): Promise<ThreadCardRow[]>;
  /** Most messages ever first, leaving out the threads already chosen: what
   *  trending falls back on when the window is quiet. */
  listBusiest(
    limit: number,
    showSexualContent: boolean,
    excludeIds: number[],
  ): Promise<ThreadCardRow[]>;
  /** Games by messages in their threads over the trending window. */
  listTalkedAboutGames(
    limit: number,
    showSexualContent: boolean,
  ): Promise<TalkedAboutGameRow[]>;
  /** The newest replies in game threads, newest first. */
  listLatestReplies(
    limit: number,
    showSexualContent: boolean,
  ): Promise<LatestReplyRow[]>;
  /** What one person has said, newest first, and the threads it's in. */
  listMemberReplies(options: ListMemberRepliesOptions): Promise<{
    rows: MemberReplyRow[];
    threads: ThreadCardRow[];
    total: number;
  }>;
  /** Messages per day over the trending window, oldest first. */
  threadActivity(threadId: number): Promise<number[]>;
  findThread(id: number): Promise<ThreadCardRow | null>;
  findPatchNotes(): Promise<ThreadCardRow | null>;
  listMessages(threadId: number): Promise<MessageCardRow[]>;
  /** The opening message, whatever part of the thread is being read. */
  findOpening(threadId: number): Promise<MessageCardRow | null>;
  /** How each of these threads opens, by thread. */
  openings(threadIds: number[]): Promise<Map<number, unknown>>;
  /** Up to `limit` top-level messages on one side of a place in the thread,
   *  nearest first, the opening message aside. From the start or the end
   *  without a place; `inclusive` counts the message at it. */
  listTopLevel(
    threadId: number,
    options: {
      direction: "after" | "before";
      place?: MessagePlace;
      inclusive?: boolean;
      limit: number;
    },
  ): Promise<MessageCardRow[]>;
  /** Every reply to these messages, oldest first. */
  listReplies(threadId: number, parentIds: number[]): Promise<MessageCardRow[]>;
  /** The first few messages still standing, the opening one included. */
  listFirstStanding(threadId: number, limit: number): Promise<MessageCardRow[]>;
  /** The newest standing message that isn't a reply. */
  latestTopLevel(threadId: number): Promise<MessageCardRow | null>;
  findMessage(id: number): Promise<MessageCardRow | null>;
  /** The thread and its opening message, together. Returns the thread id. */
  createThread(input: {
    authorId: string;
    subject:
      { kind: "game"; gameId: number } | { kind: "topic"; topic: ThreadTopic };
    title: string;
    body: unknown;
  }): Promise<number>;
  insertMessage(input: {
    threadId: number;
    parentId: number | null;
    authorId: string;
    body: unknown;
    patchNote?: unknown;
  }): Promise<MessageCardRow>;
  /** A patch notes entry's note is written with the body made from it. */
  updateMessageBody(
    id: number,
    body: unknown,
    patchNote?: unknown,
  ): Promise<MessageCardRow>;
  softDeleteMessage(id: number): Promise<void>;
  /** The bodies of this person's standing messages, for the pictures in
   *  them. */
  listBodiesByAuthor(userId: string): Promise<unknown[]>;
  deleteThread(id: number): Promise<void>;
  /** Follows a thread, unless they've turned following it off. */
  follow(userId: string, threadId: number): Promise<void>;
  setFollowing(
    userId: string,
    threadId: number,
    following: boolean,
  ): Promise<void>;
  /** Null when they've never followed it or turned it off. */
  isFollowing(userId: string, threadId: number): Promise<boolean>;
  followers(threadId: number): Promise<string[]>;
  /** Who reacted to which, and with what. */
  reactions: ReactionRepo;
}

const THREADS = "community_thread_cards";
const MESSAGES = "community_message_cards";

export const createCommunityRepository = (db: Db): CommunityRepository => ({
  async follow(userId, threadId) {
    const { error } = await db
      .from("thread_follows")
      .upsert(
        { user_id: userId, thread_id: threadId },
        { onConflict: "user_id,thread_id", ignoreDuplicates: true },
      );
    if (error) throw error;
  },

  async setFollowing(userId, threadId, following) {
    const { error } = await db
      .from("thread_follows")
      .upsert(
        { user_id: userId, thread_id: threadId, following },
        { onConflict: "user_id,thread_id" },
      );
    if (error) throw error;
  },

  async isFollowing(userId, threadId) {
    const { data, error } = await db
      .from("thread_follows")
      .select("following")
      .eq("user_id", userId)
      .eq("thread_id", threadId)
      .maybeSingle();
    if (error) throw error;
    return (data as { following: boolean } | null)?.following ?? false;
  },

  async followers(threadId) {
    const { data, error } = await db
      .from("thread_follows")
      .select("user_id")
      .eq("thread_id", threadId)
      .eq("following", true);
    if (error) throw error;
    return ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  },

  async listThreads({
    gameId,
    topic,
    participantId,
    search,
    sort,
    from,
    to,
    showSexualContent,
  }) {
    /* PostgREST cannot filter the view by a join to messages, so the
       narrowing filters each find their threads first and the list is read
       from what they have in common. */
    const narrowedBy: number[][] = [];

    if (search) {
      const { data, error } = await db.rpc("community_thread_search", {
        p_query: search,
      });
      if (error) throw error;
      narrowedBy.push(((data ?? []) as number[]).map(Number));
    }

    if (participantId) {
      // Newest first, so a prolific poster's cap falls on their oldest.
      const { data, error } = await db
        .from("community_messages")
        .select("thread_id")
        .eq("author_id", participantId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      narrowedBy.push(
        (data ?? []).map((r) => (r as { thread_id: number }).thread_id),
      );
    }

    const threadIds = narrowedBy.length
      ? [...new Set(narrowedBy[0])].filter((id) =>
          narrowedBy.every((ids) => ids.includes(id)),
        )
      : undefined;
    if (threadIds?.length === 0) return { rows: [], total: 0 };

    let builder = db
      .from(THREADS)
      .select("*", { count: "exact" })
      .neq("subject_kind", "patch_notes");

    if (gameId !== undefined) builder = builder.eq("game_id", gameId);
    if (topic === "games") builder = builder.eq("subject_kind", "game");
    else if (topic) builder = builder.eq("topic", topic);
    if (threadIds) builder = builder.in("id", threadIds);
    if (!showSexualContent) {
      builder = builder.eq("game_has_sexual_content", false);
    }

    const { data, error, count } = await builder
      .order(sort === "new" ? "created_at" : "last_activity_at", {
        ascending: false,
      })
      // id breaks ties, or deep pages repeat and skip rows.
      .order("id", { ascending: false })
      .range(from, to);
    if (error) throw error;
    return { rows: (data ?? []) as ThreadCardRow[], total: count ?? 0 };
  },

  async listTrending(limit, showSexualContent) {
    let builder = db
      .from(THREADS)
      .select("*")
      .neq("subject_kind", "patch_notes")
      .gt("recent_message_count", 0);

    if (!showSexualContent) {
      builder = builder.eq("game_has_sexual_content", false);
    }

    const { data, error } = await builder
      .order("recent_message_count", { ascending: false })
      .order("last_activity_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as ThreadCardRow[];
  },

  async listBusiest(limit, showSexualContent, excludeIds) {
    let builder = db
      .from(THREADS)
      .select("*")
      .neq("subject_kind", "patch_notes");

    if (!showSexualContent) {
      builder = builder.eq("game_has_sexual_content", false);
    }
    if (excludeIds.length > 0) {
      builder = builder.not("id", "in", `(${excludeIds.join(",")})`);
    }

    const { data, error } = await builder
      .order("message_count", { ascending: false })
      .order("last_activity_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as ThreadCardRow[];
  },

  async listTalkedAboutGames(limit, showSexualContent) {
    const { data, error } = await db.rpc("community_trending_games", {
      p_limit: limit,
      p_show_sexual: showSexualContent,
    });
    if (error) throw error;
    return (data ?? []) as TalkedAboutGameRow[];
  },

  async listLatestReplies(limit, showSexualContent) {
    const { data, error } = await db.rpc("community_latest_replies", {
      p_limit: limit,
      p_show_sexual: showSexualContent,
    });
    if (error) throw error;
    return (data ?? []) as LatestReplyRow[];
  },

  async listMemberReplies({ authorId, hidden, showSexualContent, from, to }) {
    /* Which of it this viewer can see is up to the thread, so that's settled
       before the page is cut: the count and every page agree. */
    const { data, error } = await db
      .from("community_messages")
      .select(
        "id, thread:community_threads!inner(author_id, game:games(has_sexual_content))",
      )
      .eq("author_id", authorId)
      .is("deleted_at", null)
      .neq("thread.subject_kind", "patch_notes")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1000);
    if (error) throw error;
    const seen = (
      (data ?? []) as unknown as {
        id: number;
        thread: {
          author_id: string | null;
          game: { has_sexual_content: boolean } | null;
        };
      }[]
    ).filter(
      ({ thread }) =>
        !(thread.author_id && hidden.has(thread.author_id)) &&
        (showSexualContent || !thread.game?.has_sexual_content),
    );
    const ids = seen.slice(from, to + 1).map((row) => row.id);
    if (ids.length === 0) return { rows: [], threads: [], total: seen.length };

    const messages = await db
      .from("community_messages")
      .select("id, thread_id, body, is_opening, created_at")
      .in("id", ids);
    if (messages.error) throw messages.error;
    const rows = ((messages.data ?? []) as MemberReplyRow[]).sort(
      (a, b) => ids.indexOf(a.id) - ids.indexOf(b.id),
    );
    const threads = await db
      .from(THREADS)
      .select("*")
      .in("id", [...new Set(rows.map((row) => row.thread_id))]);
    if (threads.error) throw threads.error;
    return {
      rows,
      threads: (threads.data ?? []) as ThreadCardRow[],
      total: seen.length,
    };
  },

  async threadActivity(threadId) {
    const { data, error } = await db.rpc("community_thread_activity", {
      p_thread_id: threadId,
    });
    if (error) throw error;
    return ((data ?? []) as { message_count: number }[]).map((d) =>
      Number(d.message_count),
    );
  },

  async findThread(id) {
    const { data, error } = await db
      .from(THREADS)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data as ThreadCardRow | null) ?? null;
  },

  async findPatchNotes() {
    const { data, error } = await db
      .from(THREADS)
      .select("*")
      .eq("subject_kind", "patch_notes")
      .maybeSingle();
    if (error) throw error;
    return (data as ThreadCardRow | null) ?? null;
  },

  async listMessages(threadId) {
    return allPages(async (from, to) => {
      const { data, error } = await db
        .from(MESSAGES)
        .select("*")
        .eq("thread_id", threadId)
        .order("created_at")
        .order("id")
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as MessageCardRow[];
    });
  },

  async findOpening(threadId) {
    const { data, error } = await db
      .from(MESSAGES)
      .select("*")
      .eq("thread_id", threadId)
      .eq("is_opening", true)
      .maybeSingle();
    if (error) throw error;
    return (data as MessageCardRow | null) ?? null;
  },

  async openings(threadIds) {
    if (threadIds.length === 0) return new Map();
    const { data, error } = await db
      .from("community_messages")
      .select("thread_id, body")
      .in("thread_id", threadIds)
      .eq("is_opening", true)
      .is("deleted_at", null);
    if (error) throw error;
    return new Map(
      ((data ?? []) as { thread_id: number; body: unknown }[]).map((row) => [
        row.thread_id,
        row.body,
      ]),
    );
  },

  async listTopLevel(threadId, { direction, place, inclusive, limit }) {
    const after = direction === "after";
    let builder = db
      .from(MESSAGES)
      .select("*")
      .eq("thread_id", threadId)
      .is("parent_id", null)
      .eq("is_opening", false);
    if (place) {
      const past = after ? "gt" : "lt";
      // Two can share a moment, where the id says which came first.
      builder = builder.or(
        `created_at.${past}."${place.created_at}",` +
          `and(created_at.eq."${place.created_at}",id.${past}${inclusive ? "e" : ""}.${place.id})`,
      );
    }
    const { data, error } = await builder
      .order("created_at", { ascending: after })
      .order("id", { ascending: after })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as MessageCardRow[];
  },

  async listReplies(threadId, parentIds) {
    if (parentIds.length === 0) return [];
    return allPages(async (from, to) => {
      const { data, error } = await db
        .from(MESSAGES)
        .select("*")
        // The thread as well, which is what the index is on.
        .eq("thread_id", threadId)
        .in("parent_id", parentIds)
        .order("created_at")
        .order("id")
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as MessageCardRow[];
    });
  },

  async listFirstStanding(threadId, limit) {
    const { data, error } = await db
      .from(MESSAGES)
      .select("*")
      .eq("thread_id", threadId)
      .is("deleted_at", null)
      .order("created_at")
      .order("id")
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as MessageCardRow[];
  },

  async latestTopLevel(threadId) {
    const { data, error } = await db
      .from(MESSAGES)
      .select("*")
      .eq("thread_id", threadId)
      .is("parent_id", null)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as MessageCardRow | null) ?? null;
  },

  async findMessage(id) {
    const { data, error } = await db
      .from(MESSAGES)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data as MessageCardRow | null) ?? null;
  },

  async createThread({ authorId, subject, title, body }) {
    const { data, error } =
      subject.kind === "topic"
        ? await db.rpc("create_topic_thread", {
            p_author_id: authorId,
            p_topic: subject.topic,
            p_title: title,
            p_body: body,
          })
        : await db.rpc("create_community_thread", {
            p_author_id: authorId,
            p_subject_kind: "game",
            p_game_id: subject.gameId,
            p_title: title,
            p_body: body,
          });
    if (error) throw error;
    return Number(data);
  },

  /* Writes go to the table, then the card is read back for the author and
     the tally, as reviews do. */
  async insertMessage({ threadId, parentId, authorId, body, patchNote }) {
    const { data, error } = await db
      .from("community_messages")
      .insert({
        thread_id: threadId,
        parent_id: parentId,
        author_id: authorId,
        body,
        ...(patchNote === undefined ? {} : { patch_note: patchNote }),
      })
      .select("id")
      .single();
    if (error) throw error;

    const row = await this.findMessage((data as { id: number }).id);
    if (!row) throw new Error("message vanished immediately after write");
    return row;
  },

  async updateMessageBody(id, body, patchNote) {
    const { error } = await db
      .from("community_messages")
      .update({
        body,
        edited_at: new Date().toISOString(),
        ...(patchNote === undefined ? {} : { patch_note: patchNote }),
      })
      .eq("id", id);
    if (error) throw error;

    const row = await this.findMessage(id);
    if (!row) throw new Error("message vanished immediately after write");
    return row;
  },

  async softDeleteMessage(id) {
    const { error } = await db
      .from("community_messages")
      .update({ body: null, deleted_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
  },

  async listBodiesByAuthor(userId) {
    const { data, error } = await db
      .from("community_messages")
      .select("body")
      .eq("author_id", userId)
      .is("deleted_at", null);
    if (error) throw error;
    return (data ?? []).map((r) => (r as { body: unknown }).body);
  },

  async deleteThread(id) {
    const { error } = await db.from("community_threads").delete().eq("id", id);
    if (error) throw error;
  },

  reactions: createReactionRepo(db, "community_message_votes", "message_id"),
});
