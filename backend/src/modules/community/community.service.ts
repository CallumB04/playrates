import type {
  CommunityMessage,
  CreateMessageInput,
  CreateThreadInput,
  Paginated,
  LatestReply,
  PatchNote,
  PatchNotesSummary,
  ReplyReason,
  TalkedAboutGame,
  RichTextDoc,
  ThreadCard,
  ThreadDetail,
  ThreadListQuery,
  TrendingThread,
  VoteResult,
} from "@playrates/shared";
import {
  patchNoteDoc,
  COMMUNITY_IMAGE_MAX_BYTES,
  COMMUNITY_IMAGE_MAX_EDGE,
  firstHeading,
  imageSources,
  isUpvoteMilestone,
  toExcerpt,
} from "@playrates/shared";
import {
  react,
  reactionStates,
  type ReactionsFor,
} from "../../lib/reactions.js";
import { AppError } from "../../lib/AppError.js";
import { assertAdmin } from "../../lib/authz.js";
import { cleanUpload } from "../../lib/cleanUpload.js";
import { paginate, toRange } from "../../lib/pagination.js";
import type { CommunityImageStore } from "../../config/communityImageStore.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import type { ProfileRow } from "../../types/database.types.js";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import {
  communityReplyKey,
  communityUpvotesKey,
  followedThreadKey,
} from "../notifications/notifications.mapper.js";
import {
  buildMessageTree,
  canDeleteMessage,
  toLatestReply,
  toMessage,
  toTalkedAboutGame,
  toThreadCard,
  type MessageViewer,
} from "./community.mapper.js";
import type { ProfileGate } from "../profiles/profileGate.js";
import type { BlocksRepository } from "../friends/blocks.repository.js";
import type {
  CommunityRepository,
  MessageCardRow,
  ThreadCardRow,
} from "./community.repository.js";

/** Trending shows at least this many threads where that many exist. */
const TRENDING_MIN = 3;

export const createCommunityService = (
  repo: CommunityRepository,
  profiles: ProfilesRepository,
  games: GamesRepository,
  images: CommunityImageStore,
  notifications: NotificationsRepository,
  gate: ProfileGate,
  reactionsFor: ReactionsFor,
  blocks: Pick<BlocksRepository, "hiddenFrom">,
) => {
  /** People the viewer has blocked or been blocked by, whose threads,
   *  replies and reactions each never sees of the other. */
  const hiddenFor = async (viewerId: string | undefined) =>
    viewerId ? await blocks.hiddenFrom(viewerId) : new Set<string>();
  const visibleTo =
    (hidden: Set<string>) =>
    <T extends { author_id: string | null }>(row: T): boolean =>
      !row.author_id || !hidden.has(row.author_id);

  const viewerProfile = async (
    viewerId: string | undefined,
  ): Promise<ProfileRow | null> =>
    viewerId ? await profiles.findById(viewerId) : null;

  const viewerFor = async (
    viewerId: string | undefined,
    thread: ThreadCardRow,
    rows: MessageCardRow[],
    hidden?: Set<string>,
  ): Promise<MessageViewer> => {
    const profile = await viewerProfile(viewerId);
    return {
      viewerId,
      isAdmin: profile?.is_admin ?? false,
      isPatchNotes: thread.subject_kind === "patch_notes",
      reactions: await reactionStates(
        repo.reactions,
        viewerId,
        rows.map((r) => r.id),
        hidden ?? (await hiddenFor(viewerId)),
      ),
    };
  };

  const requireThread = async (threadId: number): Promise<ThreadCardRow> => {
    const thread = await repo.findThread(threadId);
    if (!thread) throw AppError.notFound("Thread");
    return thread;
  };

  /** Opt-in, so signed out and unknown both mean no. */
  const canSeeExplicit = async (viewerId: string | undefined) =>
    (await viewerProfile(viewerId))?.show_sexual_content ?? false;

  /** A thread about an adult game is missing to anyone who hasn't chosen
   *  to see them: to read, to answer, to react to. Editing and deleting
   *  what's already theirs is left alone. */
  const requireVisibleThread = async (
    threadId: number,
    viewerId: string | undefined,
  ): Promise<ThreadCardRow> => {
    const thread = await requireThread(threadId);
    if (thread.game_has_sexual_content && !(await canSeeExplicit(viewerId))) {
      throw AppError.notFound("Thread");
    }
    if (!visibleTo(await hiddenFor(viewerId))(thread)) {
      throw AppError.notFound("Thread");
    }
    return thread;
  };

  const requireMessage = async (messageId: number): Promise<MessageCardRow> => {
    const message = await repo.findMessage(messageId);
    if (!message || message.deleted_at) throw AppError.notFound("Message");
    return message;
  };

  /* Only pictures that went through our upload, and only the uploads of
     whoever the message belongs to. Anything else would let a message load
     whatever it liked from wherever it liked, and deleting it would delete
     a picture someone else is still showing. */
  const assertOwnImages = (body: RichTextDoc, uploaders: string[]): void => {
    // Every image in the document, not only the top level: a list item can
    // hold one too.
    const ok = imageSources(body).every((src) => {
      const owner = images.ownerOf(src);
      return owner !== null && uploaders.includes(owner);
    });
    if (!ok) throw AppError.validation("Images must be uploaded to PlayRates");
  };

  /* Best effort. By the time a picture is let go the change that dropped it
     has landed, and failing the request for a leftover file would have
     someone retry something that worked. A missed one is swept later.
     Messages from before uploads were tied to their author can still hold
     someone else's picture, so only the author's own files go. */
  const discard = (authorId: string | null, urls: string[]) =>
    images
      .remove(urls.filter((url) => images.ownerOf(url) === authorId))
      .catch(() => undefined);

  /* How long an upload may sit in no message before it is swept: long
     enough to write the message it was uploaded for. */
  const UNPOSTED_GRACE_MS = 24 * 60 * 60 * 1000;

  const sweepUnposted = async (userId: string, keep: string) => {
    const [uploads, bodies] = await Promise.all([
      images.listUploads(userId),
      repo.listBodiesByAuthor(userId),
    ]);
    const posted = new Set(bodies.flatMap(imageSources));
    const cutoff = Date.now() - UNPOSTED_GRACE_MS;
    await images.remove(
      uploads
        .filter(
          (upload) =>
            upload.url !== keep &&
            !posted.has(upload.url) &&
            Date.parse(upload.createdAt) < cutoff,
        )
        .map((upload) => upload.url),
    );
  };

  const messageFor = async (
    viewerId: string,
    row: MessageCardRow,
  ): Promise<CommunityMessage> => {
    const thread = await requireThread(row.thread_id);
    return toMessage(row, await viewerFor(viewerId, thread, [row]));
  };

  return {
    async listThreads(
      { gameId, topic, participant, q, sort, ...pagination }: ThreadListQuery,
      viewerId?: string,
    ): Promise<Paginated<ThreadCard>> {
      const explicit = await canSeeExplicit(viewerId);
      // An adult game's threads are missing as the game is.
      if (gameId !== undefined) {
        const game = await games.findById(gameId);
        if (!game || (game.has_sexual_content && !explicit)) {
          throw AppError.notFound("Game");
        }
      }
      // One person's threads are part of their profile, so theirs to hide.
      const participantProfile = participant
        ? await gate(participant, viewerId)
        : null;
      const { from, to } = toRange(pagination);
      const { rows, total } = await repo.listThreads({
        gameId,
        topic,
        participantId: participantProfile?.id,
        search: q,
        sort,
        from,
        to,
        // Hidden from anyone who hasn't chosen to see them, wherever the
        // list is: a game's, a person's or the front page.
        showSexualContent: explicit,
      });
      const hidden = await hiddenFor(viewerId);
      return paginate(
        rows.filter(visibleTo(hidden)).map(toThreadCard),
        pagination,
        total,
      );
    },

    async trending(
      limit: number,
      viewerId?: string,
    ): Promise<TrendingThread[]> {
      const explicit =
        (await viewerProfile(viewerId))?.show_sexual_content ?? false;
      const hidden = await hiddenFor(viewerId);
      const recent = (await repo.listTrending(limit, explicit)).filter(
        visibleTo(hidden),
      );
      // A quiet fortnight still shows a few threads: the busiest ever.
      const floor = Math.min(limit, TRENDING_MIN);
      const rows =
        recent.length >= floor
          ? recent
          : [
              ...recent,
              ...(
                await repo.listBusiest(
                  floor - recent.length,
                  explicit,
                  recent.map((row) => row.id),
                )
              ).filter(visibleTo(hidden)),
            ];
      return Promise.all(
        rows.map(async (row, index) => ({
          ...toThreadCard(row),
          rank: index + 1,
          activity: await repo.threadActivity(row.id),
        })),
      );
    },

    async talkedAboutGames(
      limit: number,
      viewerId?: string,
    ): Promise<TalkedAboutGame[]> {
      const rows = await repo.listTalkedAboutGames(
        limit,
        (await viewerProfile(viewerId))?.show_sexual_content ?? false,
      );
      return rows.map(toTalkedAboutGame);
    },

    async latestReplies(
      limit: number,
      viewerId?: string,
    ): Promise<LatestReply[]> {
      const rows = await repo.listLatestReplies(
        limit,
        (await viewerProfile(viewerId))?.show_sexual_content ?? false,
      );
      return rows
        .filter(visibleTo(await hiddenFor(viewerId)))
        .map(toLatestReply);
    },

    async patchNotes(): Promise<PatchNotesSummary> {
      const thread = await repo.findPatchNotes();
      if (!thread) throw AppError.notFound("Patch notes");

      const latest = (await repo.listMessages(thread.id))
        .filter((m) => m.parent_id === null && !m.deleted_at)
        .at(-1);
      return {
        thread: toThreadCard(thread),
        latest: latest
          ? {
              title:
                (latest.patch_note as PatchNote | null | undefined)?.title ??
                firstHeading(latest.body as RichTextDoc),
              createdAt: latest.created_at,
            }
          : null,
      };
    },

    async getThread(
      threadId: number,
      viewerId?: string,
    ): Promise<ThreadDetail> {
      const thread = await requireVisibleThread(threadId, viewerId);
      const hidden = await hiddenFor(viewerId);
      const rows = (await repo.listMessages(threadId)).filter(
        visibleTo(hidden),
      );
      const viewer = await viewerFor(viewerId, thread, rows, hidden);
      // Opening it is looking: its replies start counting again from here.
      if (viewerId) {
        await notifications.markReadByKey(
          viewerId,
          followedThreadKey(threadId),
        );
      }
      return {
        thread: toThreadCard(thread),
        messages: buildMessageTree(rows, viewer),
        canPost: viewer.isPatchNotes ? viewer.isAdmin : true,
        canDeleteThread: viewer.isAdmin && !viewer.isPatchNotes,
        following: viewerId
          ? await repo.isFollowing(viewerId, threadId)
          : false,
      };
    },

    async createThread(
      userId: string,
      input: CreateThreadInput,
    ): Promise<ThreadDetail> {
      const { subject } = input;
      if (subject.kind === "game") {
        const game = await games.findById(subject.gameId);
        if (
          !game ||
          (game.has_sexual_content && !(await canSeeExplicit(userId)))
        ) {
          throw AppError.notFound("Game");
        }
      }
      assertOwnImages(input.body, [userId]);

      const threadId = await repo.createThread({
        authorId: userId,
        subject,
        title: input.title,
        body: input.body,
      });
      await repo.follow(userId, threadId);
      return this.getThread(threadId, userId);
    },

    async postMessage(
      userId: string,
      threadId: number,
      input: CreateMessageInput,
    ): Promise<CommunityMessage> {
      const thread = await requireVisibleThread(threadId, userId);

      if (thread.subject_kind === "patch_notes") {
        assertAdmin(await profiles.findById(userId));
        if (input.parentId) {
          throw AppError.validation("Patch notes take entries, not replies");
        }
      }

      /* One level deep: a reply to a reply joins its parent's replies, and a
         reply to the opening message is a top-level message of its own. */
      let parentId: number | null = null;
      let answered: MessageCardRow | null = null;
      if (input.parentId) {
        const parent = await repo.findMessage(input.parentId);
        answered = parent;
        if (
          !parent ||
          parent.thread_id !== threadId ||
          !visibleTo(await hiddenFor(userId))(parent)
        ) {
          throw AppError.notFound("Message");
        }
        if (parent.deleted_at) {
          throw AppError.validation("That message has been deleted");
        }
        parentId = parent.is_opening ? null : (parent.parent_id ?? parent.id);
      }

      assertOwnImages(input.body, [userId]);
      const row = await repo.insertMessage({
        threadId,
        parentId,
        authorId: userId,
        body: input.body,
      });

      /* Everyone with a stake in it hears, once, with why: whoever was
         answered; everyone else in the conversation it joined (a message
         and its replies), so an exchange under one reply reaches all who
         took part in it and no one outside it; and the thread's author,
         for anything posted in their thread. */
      const reasons = new Map<string, ReplyReason>();
      const hear = (id: string | null, reason: ReplyReason) => {
        if (id && id !== userId && !reasons.has(id)) reasons.set(id, reason);
      };
      if (answered && !answered.is_opening) hear(answered.author_id, "reply");
      // Before the conversation, so a thread's author reads "your thread".
      hear(thread.author_id, "thread");
      if (parentId !== null) {
        for (const m of await repo.listMessages(threadId)) {
          if (
            (m.id === parentId || m.parent_id === parentId) &&
            !m.deleted_at
          ) {
            hear(m.author_id, "conversation");
          }
        }
      }

      const excerpt = toExcerpt(input.body, 140, { hideSpoilers: true });
      for (const [recipient, reason] of reasons) {
        await notifications.raise({
          userId: recipient,
          kind: "community_reply",
          actorId: userId,
          dedupeKey: communityReplyKey(row.id),
          data: {
            threadId,
            threadTitle: thread.title,
            messageId: row.id,
            excerpt,
            reason,
            // So a push or an email can stay quiet for anyone who hasn't
            // chosen to see adult games.
            ...(thread.game_has_sexual_content ? { adult: true } : {}),
          },
        });
      }

      if (thread.subject_kind !== "patch_notes") {
        await repo.follow(userId, threadId);
        // Everyone else following it, counted into one row each.
        for (const follower of await repo.followers(threadId)) {
          if (follower === userId || reasons.has(follower)) continue;
          await notifications.bumpFollowedThread(
            follower,
            followedThreadKey(threadId),
            {
              threadId,
              threadTitle: thread.title,
              gameTitle: thread.game_title,
              coverUrl: thread.game_cover_url,
              following: true,
              messageId: row.id,
              excerpt,
              ...(thread.game_has_sexual_content ? { adult: true } : {}),
            },
            userId,
          );
        }
      }

      return messageFor(userId, row);
    },

    /** Follows a thread or stops, from the thread itself. */
    async setFollowing(
      userId: string,
      threadId: number,
      following: boolean,
    ): Promise<void> {
      const thread = await requireVisibleThread(threadId, userId);
      if (thread.subject_kind === "patch_notes") {
        throw AppError.validation("The patch notes can’t be followed");
      }
      await repo.setFollowing(userId, threadId, following);
    },

    /** A new release in the patch notes: the note as written, and the body
     *  made from it for everything that reads a body. Admins only. */
    async postPatchNote(
      userId: string,
      note: PatchNote,
    ): Promise<CommunityMessage> {
      assertAdmin(await profiles.findById(userId));
      const thread = await repo.findPatchNotes();
      if (!thread) throw AppError.notFound("Patch notes");
      const row = await repo.insertMessage({
        threadId: thread.id,
        parentId: null,
        authorId: userId,
        body: patchNoteDoc(note),
        patchNote: note,
      });
      return messageFor(userId, row);
    },

    async editPatchNote(
      userId: string,
      messageId: number,
      note: PatchNote,
    ): Promise<CommunityMessage> {
      assertAdmin(await profiles.findById(userId));
      const message = await requireMessage(messageId);
      const thread = await requireThread(message.thread_id);
      if (
        thread.subject_kind !== "patch_notes" ||
        message.parent_id !== null ||
        message.deleted_at
      ) {
        throw AppError.notFound("Patch notes entry");
      }
      const row = await repo.updateMessageBody(
        messageId,
        patchNoteDoc(note),
        note,
      );
      return messageFor(userId, row);
    },

    async editMessage(
      userId: string,
      messageId: number,
      body: RichTextDoc,
    ): Promise<CommunityMessage> {
      const message = await requireMessage(messageId);
      const thread = await requireThread(message.thread_id);
      const viewer = await viewerFor(userId, thread, []);

      if (message.is_opening && !viewer.isPatchNotes) {
        throw AppError.forbidden(
          "The opening message of a thread cannot be edited",
        );
      }
      const allowed = viewer.isPatchNotes
        ? viewer.isAdmin
        : message.author_id === userId;
      if (!allowed) throw AppError.forbidden("You cannot edit this message");

      // An admin keeping up patch notes may add their own pictures to
      // another admin's entry.
      assertOwnImages(
        body,
        [message.author_id, userId].filter((id): id is string => id !== null),
      );
      const updated = await repo.updateMessageBody(messageId, body);

      const kept = new Set(imageSources(body));
      const dropped = imageSources(message.body).filter(
        (src) => !kept.has(src),
      );
      await discard(message.author_id, dropped);
      if (userId !== message.author_id) await discard(userId, dropped);
      return messageFor(userId, updated);
    },

    async deleteMessage(userId: string, messageId: number): Promise<void> {
      const message = await requireMessage(messageId);
      const thread = await requireThread(message.thread_id);
      const viewer = await viewerFor(userId, thread, []);
      if (!canDeleteMessage(message, viewer)) {
        throw AppError.forbidden(
          message.is_opening
            ? "The opening message goes only with its thread"
            : "You cannot delete this message",
        );
      }
      await repo.softDeleteMessage(messageId);
      await discard(message.author_id, imageSources(message.body));
      await notifications.removeByKey(communityReplyKey(messageId));
      await notifications.removeByKey(communityUpvotesKey(messageId));
    },

    async deleteThread(userId: string, threadId: number): Promise<void> {
      assertAdmin(await profiles.findById(userId));
      const thread = await requireThread(threadId);
      if (thread.subject_kind === "patch_notes") {
        throw AppError.forbidden("The patch notes cannot be deleted");
      }
      // Read before the delete: the messages cascade away with the thread.
      const messages = await repo.listMessages(threadId);
      // Its notifications go by trigger, whichever way the thread is deleted.
      await repo.deleteThread(threadId);
      await Promise.all(
        messages.map((m) => discard(m.author_id, imageSources(m.body))),
      );
    },

    /** A reaction, as on reviews: the same one again takes it back. */
    async toggleVote(
      userId: string,
      messageId: number,
      reaction?: string,
    ): Promise<VoteResult> {
      const message = await requireMessage(messageId);
      await requireVisibleThread(message.thread_id, userId);
      if (!visibleTo(await hiddenFor(userId))(message)) {
        throw AppError.notFound("Message");
      }
      if (message.author_id === userId) {
        throw AppError.forbidden("You cannot react to your own message");
      }

      const { state, added } = await react(
        repo.reactions,
        reactionsFor,
        userId,
        messageId,
        reaction,
      );
      const voteCount = state.voteCount;

      if (added && message.author_id && isUpvoteMilestone(voteCount)) {
        const thread = await requireThread(message.thread_id);
        await notifications.raiseMilestone(
          message.author_id,
          "community_upvote_milestone",
          communityUpvotesKey(messageId),
          voteCount,
          {
            threadId: thread.id,
            threadTitle: thread.title,
            messageId,
            excerpt: toExcerpt(message.body as RichTextDoc, 140, {
              hideSpoilers: true,
            }),
            ...(thread.game_has_sexual_content ? { adult: true } : {}),
          },
        );
      }

      return state;
    },

    async uploadImage(userId: string, bytes: Buffer): Promise<{ url: string }> {
      if (bytes.length === 0)
        throw AppError.badRequest("No image was uploaded");
      if (bytes.length > COMMUNITY_IMAGE_MAX_BYTES) {
        throw AppError.badRequest("That picture is too large");
      }
      const clean = await cleanUpload(bytes, {
        maxEdge: COMMUNITY_IMAGE_MAX_EDGE,
        maxBytes: COMMUNITY_IMAGE_MAX_BYTES,
      });
      const url = await images.put(userId, clean);
      /* Pictures uploaded and never posted, swept here rather than on a
         schedule: this is the one moment they can pile up. Like discard, a
         sweep that fails leaves them for the next upload. */
      await sweepUnposted(userId, url).catch(() => undefined);
      return { url };
    },
  };
};

export type CommunityService = ReturnType<typeof createCommunityService>;
