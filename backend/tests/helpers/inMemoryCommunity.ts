import { TRENDING_WINDOW_DAYS, toPlainText } from "@playrates/shared";
import { createMemoryReactionRepo } from "./inMemoryReactions.js";
import type { RichTextDoc } from "@playrates/shared";
import type {
  CommunityRepository,
  MessageCardRow,
  ThreadCardRow,
} from "../../src/modules/community/community.repository.js";
import type { CommunityMessageRow } from "../../src/types/database.types.js";
import type { InMemoryState } from "./inMemoryRepos.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The community repository over plain arrays. The view arithmetic — counts
 * that skip deleted messages, the newest four faces, the fourteen-day window —
 * is reimplemented here so the service is tested against the same contract
 * the SQL keeps.
 */
export const createInMemoryCommunity = (
  state: InMemoryState,
): CommunityRepository => {
  let nextThreadId = 5000;
  let nextMessageId = 6000;

  const profile = (id: string | null) =>
    id ? state.profiles.find((p) => p.id === id) : undefined;

  const live = (threadId: number) =>
    state.communityMessages.filter(
      (m) => m.thread_id === threadId && !m.deleted_at,
    );

  const card = (threadId: number): ThreadCardRow | null => {
    const t = state.communityThreads.find((x) => x.id === threadId);
    if (!t) return null;
    const game = state.games.find((g) => g.id === t.game_id);
    const author = profile(t.author_id);
    const messages = live(t.id);
    const windowStart = Date.now() - TRENDING_WINDOW_DAYS * DAY_MS;

    const lastPost = new Map<string, string>();
    for (const m of messages) {
      if (!m.author_id) continue;
      const seen = lastPost.get(m.author_id);
      if (!seen || m.created_at > seen) lastPost.set(m.author_id, m.created_at);
    }
    const contributors = [...lastPost.entries()]
      .sort((a, b) => b[1].localeCompare(a[1]))
      .slice(0, 4)
      .flatMap(([id]) => {
        const p = profile(id);
        return p
          ? [
              {
                username: p.username,
                avatar_url: p.avatar_url,
                accent: p.accent,
              },
            ]
          : [];
      });

    return {
      ...t,
      game_title: game?.title ?? null,
      game_slug: game?.slug ?? null,
      game_cover_url: game ? (game.box_art_url ?? game.cover_url) : null,
      game_banner_url: game?.banner_url ?? null,
      game_has_sexual_content: game?.has_sexual_content ?? false,
      author_username: author?.username ?? null,
      author_first_name: author?.first_name ?? null,
      author_avatar_url: author?.avatar_url ?? null,
      author_accent: author?.accent ?? null,
      message_count: messages.length,
      contributor_count: new Set(
        messages.map((m) => m.author_id).filter(Boolean),
      ).size,
      recent_message_count: messages.filter(
        (m) => Date.parse(m.created_at) > windowStart,
      ).length,
      contributors,
    };
  };

  const messageCard = (m: CommunityMessageRow): MessageCardRow => {
    const author = profile(m.author_id);
    return {
      ...m,
      author_username: author?.username ?? null,
      author_first_name: author?.first_name ?? null,
      author_avatar_url: author?.avatar_url ?? null,
      author_accent: author?.accent ?? null,
      vote_count: state.communityVotes.filter((v) => v.message_id === m.id)
        .length,
    };
  };

  const cards = () => state.communityThreads.flatMap((t) => card(t.id) ?? []);

  // community_thread_search: the title, the game, or a standing message.
  const matches = (c: ThreadCardRow, search: string) => {
    const term = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(term) ||
      (c.game_title ?? "").toLowerCase().includes(term) ||
      live(c.id).some((m) =>
        toPlainText(m.body as RichTextDoc)
          .toLowerCase()
          .includes(term),
      )
    );
  };

  const insert = (
    row: Omit<
      CommunityMessageRow,
      "id" | "created_at" | "edited_at" | "deleted_at"
    >,
  ): CommunityMessageRow => {
    const created: CommunityMessageRow = {
      ...row,
      id: nextMessageId++,
      created_at: new Date().toISOString(),
      edited_at: null,
      deleted_at: null,
    };
    state.communityMessages.push(created);
    // the trigger
    const thread = state.communityThreads.find((t) => t.id === row.thread_id);
    if (thread) thread.last_activity_at = created.created_at;
    return created;
  };

  return {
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
      const key = sort === "new" ? "created_at" : "last_activity_at";
      const joined = new Set(
        state.communityMessages
          .filter((m) => m.author_id === participantId && !m.deleted_at)
          .map((m) => m.thread_id),
      );
      const rows = cards()
        .filter((c) => c.subject_kind !== "patch_notes")
        .filter((c) => gameId === undefined || c.game_id === gameId)
        .filter(
          (c) =>
            !topic ||
            (topic === "games" ? c.subject_kind === "game" : c.topic === topic),
        )
        .filter((c) => !participantId || joined.has(c.id))
        .filter((c) => !search || matches(c, search))
        .filter((c) => showSexualContent || !c.game_has_sexual_content)
        .sort((a, b) => b[key].localeCompare(a[key]) || b.id - a.id);
      return { rows: rows.slice(from, to + 1), total: rows.length };
    },

    async listMemberReplies({ authorId, hidden, showSexualContent, from, to }) {
      const threads = cards().filter(
        (c) =>
          c.subject_kind !== "patch_notes" &&
          !(c.author_id && hidden.has(c.author_id)) &&
          (showSexualContent || !c.game_has_sexual_content),
      );
      const said = state.communityMessages
        .filter(
          (m) =>
            m.author_id === authorId &&
            !m.deleted_at &&
            threads.some((c) => c.id === m.thread_id),
        )
        .sort(
          (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id,
        );
      const rows = said.slice(from, to + 1);
      return {
        rows,
        threads: threads.filter((c) => rows.some((m) => m.thread_id === c.id)),
        total: said.length,
      };
    },

    async listTrending(limit, showSexualContent) {
      return cards()
        .filter(
          (c) => c.subject_kind !== "patch_notes" && c.recent_message_count > 0,
        )
        .filter((c) => showSexualContent || !c.game_has_sexual_content)
        .sort(
          (a, b) =>
            b.recent_message_count - a.recent_message_count ||
            b.last_activity_at.localeCompare(a.last_activity_at),
        )
        .slice(0, limit);
    },

    async listBusiest(limit, showSexualContent, excludeIds) {
      return cards()
        .filter(
          (c) => c.subject_kind !== "patch_notes" && !excludeIds.includes(c.id),
        )
        .filter((c) => showSexualContent || !c.game_has_sexual_content)
        .sort(
          (a, b) =>
            b.message_count - a.message_count ||
            b.last_activity_at.localeCompare(a.last_activity_at),
        )
        .slice(0, limit);
    },

    async listTalkedAboutGames(limit, showSexualContent) {
      const windowStart = Date.now() - TRENDING_WINDOW_DAYS * DAY_MS;
      const byGame = new Map<number, { count: number; latest: string }>();
      for (const m of state.communityMessages) {
        if (m.deleted_at || Date.parse(m.created_at) <= windowStart) continue;
        const thread = state.communityThreads.find((t) => t.id === m.thread_id);
        if (!thread || thread.subject_kind !== "game" || !thread.game_id)
          continue;
        const game = state.games.find((g) => g.id === thread.game_id);
        if (!game || (!showSexualContent && game.has_sexual_content)) continue;
        const seen = byGame.get(game.id) ?? { count: 0, latest: "" };
        byGame.set(game.id, {
          count: seen.count + 1,
          latest: m.created_at > seen.latest ? m.created_at : seen.latest,
        });
      }
      return [...byGame.entries()]
        .sort(
          ([a, x], [b, y]) =>
            y.count - x.count || y.latest.localeCompare(x.latest) || a - b,
        )
        .slice(0, limit)
        .map(([id, { count }]) => {
          const game = state.games.find((g) => g.id === id)!;
          return {
            game_id: id,
            title: game.title,
            cover_url: game.box_art_url ?? game.cover_url,
            recent_message_count: count,
          };
        });
    },

    async listLatestReplies(limit, showSexualContent) {
      return state.communityMessages
        .filter((m) => !m.is_opening && !m.deleted_at)
        .flatMap((m) => {
          const thread = state.communityThreads.find(
            (t) => t.id === m.thread_id,
          );
          if (!thread || thread.subject_kind === "patch_notes") return [];
          const game = state.games.find((g) => g.id === thread.game_id);
          if (!showSexualContent && game?.has_sexual_content) return [];
          const author = profile(m.author_id);
          return [
            {
              id: m.id,
              thread_id: thread.id,
              thread_title: thread.title,
              body: m.body,
              created_at: m.created_at,
              author_id: m.author_id,
              author_username: author?.username ?? null,
              author_first_name: author?.first_name ?? null,
              author_avatar_url: author?.avatar_url ?? null,
              author_accent: author?.accent ?? null,
            },
          ];
        })
        .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
        .slice(0, limit);
    },

    async threadActivity(threadId) {
      const today = new Date().toISOString().slice(0, 10);
      const days = Array.from({ length: TRENDING_WINDOW_DAYS }, (_, i) =>
        new Date(Date.parse(today) - (TRENDING_WINDOW_DAYS - 1 - i) * DAY_MS)
          .toISOString()
          .slice(0, 10),
      );
      const messages = live(threadId);
      return days.map(
        (day) =>
          messages.filter((m) => m.created_at.slice(0, 10) === day).length,
      );
    },

    async findThread(id) {
      return card(id);
    },

    async findPatchNotes() {
      const t = state.communityThreads.find(
        (x) => x.subject_kind === "patch_notes",
      );
      return t ? card(t.id) : null;
    },

    async listMessages(threadId) {
      return state.communityMessages
        .filter((m) => m.thread_id === threadId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id)
        .map(messageCard);
    },

    async findOpening(threadId) {
      return (
        (await this.listMessages(threadId)).find((m) => m.is_opening) ?? null
      );
    },

    async openings(threadIds) {
      const found = await Promise.all(
        threadIds.map(async (id) => [id, await this.findOpening(id)] as const),
      );
      return new Map(
        found.flatMap(([id, row]) =>
          row && !row.deleted_at ? [[id, row.body] as const] : [],
        ),
      );
    },

    async listTopLevel(threadId, { direction, place, inclusive, limit }) {
      const rows = (await this.listMessages(threadId)).filter(
        (m) => m.parent_id === null && !m.is_opening,
      );
      if (direction === "before") rows.reverse();
      const side = direction === "after" ? 1 : -1;
      return rows
        .filter((m) => {
          if (!place) return true;
          const order =
            m.created_at.localeCompare(place.created_at) || m.id - place.id;
          return order === 0 ? !!inclusive : Math.sign(order) === side;
        })
        .slice(0, limit);
    },

    async listReplies(threadId, parentIds) {
      return (await this.listMessages(threadId)).filter(
        (m) => m.parent_id !== null && parentIds.includes(m.parent_id),
      );
    },

    async listFirstStanding(threadId, limit) {
      return (await this.listMessages(threadId))
        .filter((m) => !m.deleted_at)
        .slice(0, limit);
    },

    async latestTopLevel(threadId) {
      return (
        (await this.listMessages(threadId))
          .filter((m) => m.parent_id === null && !m.deleted_at)
          .at(-1) ?? null
      );
    },

    async findMessage(id) {
      const m = state.communityMessages.find((x) => x.id === id);
      return m ? messageCard(m) : null;
    },

    async createThread({ authorId, subject, title, body }) {
      const now = new Date().toISOString();
      const id = nextThreadId++;
      state.communityThreads.push({
        id,
        subject_kind: subject.kind,
        game_id: subject.kind === "game" ? subject.gameId : null,
        topic: subject.kind === "topic" ? subject.topic : null,
        title,
        author_id: authorId,
        created_at: now,
        last_activity_at: now,
      });
      insert({
        thread_id: id,
        parent_id: null,
        author_id: authorId,
        body,
        is_opening: true,
      });
      return id;
    },

    async insertMessage({ threadId, parentId, authorId, body, patchNote }) {
      return messageCard(
        insert({
          thread_id: threadId,
          parent_id: parentId,
          author_id: authorId,
          body,
          is_opening: false,
          patch_note: patchNote ?? null,
        }),
      );
    },

    async updateMessageBody(id, body, patchNote) {
      const m = state.communityMessages.find((x) => x.id === id);
      if (!m) throw new Error("no such message");
      m.body = body;
      if (patchNote !== undefined) m.patch_note = patchNote;
      m.edited_at = new Date().toISOString();
      return messageCard(m);
    },

    async softDeleteMessage(id) {
      const m = state.communityMessages.find((x) => x.id === id);
      if (!m) return;
      m.body = null;
      m.deleted_at = new Date().toISOString();
    },

    async listBodiesByAuthor(userId) {
      return state.communityMessages
        .filter((m) => m.author_id === userId && !m.deleted_at)
        .map((m) => m.body);
    },

    async deleteThread(id) {
      // the community_threads_clear_notifications trigger
      state.notifications = state.notifications.filter(
        (n) =>
          !(
            [
              "community_reply",
              "community_thread_activity",
              "community_upvote_milestone",
            ].includes(n.kind) && n.data.threadId === id
          ),
      );
      const gone = new Set(
        state.communityMessages
          .filter((m) => m.thread_id === id)
          .map((m) => m.id),
      );
      state.communityThreads = state.communityThreads.filter(
        (t) => t.id !== id,
      );
      state.communityMessages = state.communityMessages.filter(
        (m) => !gone.has(m.id),
      );
      state.communityVotes = state.communityVotes.filter(
        (v) => !gone.has(v.message_id),
      );
    },

    async follow(userId, threadId) {
      if (
        !state.threadFollows.some(
          (f) => f.user_id === userId && f.thread_id === threadId,
        )
      ) {
        state.threadFollows.push({
          user_id: userId,
          thread_id: threadId,
          following: true,
        });
      }
    },
    async setFollowing(userId, threadId, following) {
      const row = state.threadFollows.find(
        (f) => f.user_id === userId && f.thread_id === threadId,
      );
      if (row) row.following = following;
      else
        state.threadFollows.push({
          user_id: userId,
          thread_id: threadId,
          following,
        });
    },
    async isFollowing(userId, threadId) {
      return state.threadFollows.some(
        (f) => f.user_id === userId && f.thread_id === threadId && f.following,
      );
    },
    async followers(threadId) {
      return state.threadFollows
        .filter((f) => f.thread_id === threadId && f.following)
        .map((f) => f.user_id);
    },

    reactions: createMemoryReactionRepo(
      () => state.communityVotes,
      (next) => (state.communityVotes = next),
      "message_id",
    ),
  };
};
