import type {
  CommunityMessage,
  CreateMessageInput,
  CreateThreadInput,
  Paginated,
  LatestReply,
  MemberReply,
  MemberReplyQuery,
  PatchNote,
  PatchNotesSummary,
  ReplyReason,
  TalkedAboutGame,
  RichTextDoc,
  ThreadCard,
  ThreadDetail,
  ThreadListQuery,
  ThreadPageQuery,
  ThreadSubject,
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
import type { Defer } from "../../lib/afterResponse.js";
import { AppError } from "../../lib/AppError.js";
import { assertAdmin } from "../../lib/authz.js";
import { cleanUpload } from "../../lib/cleanUpload.js";
import { paginate, toRange } from "../../lib/pagination.js";
import type { CommunityImageStore } from "../../config/communityImageStore.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import type { GameRow, ProfileRow } from "../../types/database.types.js";
import { keptTone } from "../games/artTone.js";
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
  toMemberReply,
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

/** Two lines beside a cover, at the widest a row gets. */
const EXCERPT_MAX = 220;

const ADULT_RATINGS = new Set(["Mature", "Adults Only"]);

/** What the top of the community needs to know of a game's wide art before
 *  filling the screen with it. */
const withArtFacts = (
  subject: ThreadSubject,
  gameOf: Map<number, GameRow>,
): ThreadSubject => {
  const row = subject.kind === "game" && gameOf.get(subject.game.id);
  if (!row) return subject;
  return {
    ...subject,
    game: {
      ...subject.game,
      artTone: keptTone(row),
      mature:
        row.pegi_rating === "18" || ADULT_RATINGS.has(row.esrb_rating ?? ""),
    },
  };
};

/** At least this many messages come above the one a link names. */
const CONTEXT_ABOVE = 5;

/** A few at a time, and one that fails doesn't stop the rest; the first
 *  failure is thrown once all have had their turn. */
const inBatches = async (
  jobs: (() => Promise<unknown>)[],
  size = 10,
): Promise<void> => {
  const failures: unknown[] = [];
  for (let i = 0; i < jobs.length; i += size) {
    const done = await Promise.allSettled(
      jobs.slice(i, i + size).map((job) => job()),
    );
    for (const r of done) if (r.status === "rejected") failures.push(r.reason);
  }
  if (failures.length > 0) throw failures[0];
};

export const createCommunityService = (
  repo: CommunityRepository,
  profiles: ProfilesRepository,
  games: GamesRepository,
  images: CommunityImageStore,
  notifications: NotificationsRepository,
  gate: ProfileGate,
  reactionsFor: ReactionsFor,
  blocks: Pick<BlocksRepository, "hiddenFrom">,
  defer: Defer,
) => {
  /** People the viewer has blocked or been blocked by, whose threads,
   *  replies and reactions each never sees of the other. */
  const hiddenFor = async (viewerId: string | undefined) =>
    viewerId ? await blocks.hiddenFrom(viewerId) : new Set<string>();
  const visibleTo =
    (hidden: Set<string>) =>
    <T extends { author_id: string | null }>(row: T): boolean =>
      !row.author_id || !hidden.has(row.author_id);
  /** The same, inside a thread. The patch notes are PlayRates' own, so
   *  blocking whoever writes them doesn't take them away. */
  const visibleIn = (
    thread: Pick<ThreadCardRow, "subject_kind">,
    hidden: Set<string>,
  ) => (thread.subject_kind === "patch_notes" ? () => true : visibleTo(hidden));

  /** Cards without the faces of anyone hidden from the viewer. */
  const cardsOf = async (
    rows: ThreadCardRow[],
    hidden: Set<string>,
  ): Promise<ThreadCard[]> => {
    const names =
      hidden.size > 0
        ? await profiles.usernamesOf([...hidden])
        : new Set<string>();
    return rows.map((row) => toThreadCard(row, names));
  };

  const viewerProfile = async (
    viewerId: string | undefined,
  ): Promise<ProfileRow | null> =>
    viewerId ? await profiles.findById(viewerId) : null;

  const viewerFor = async (
    viewerId: string | undefined,
    thread: ThreadCardRow,
    rows: MessageCardRow[],
    known?: { hidden: Set<string>; profile: ProfileRow | null },
  ): Promise<MessageViewer> => {
    const profile = known ? known.profile : await viewerProfile(viewerId);
    return {
      viewerId,
      isAdmin: profile?.is_admin ?? false,
      isPatchNotes: thread.subject_kind === "patch_notes",
      reactions: await reactionStates(
        repo.reactions,
        viewerId,
        rows.map((r) => r.id),
        known?.hidden ?? (await hiddenFor(viewerId)),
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
  ): Promise<{
    thread: ThreadCardRow;
    hidden: Set<string>;
    profile: ProfileRow | null;
  }> => {
    const [thread, hidden, profile] = await Promise.all([
      requireThread(threadId),
      hiddenFor(viewerId),
      viewerProfile(viewerId),
    ]);
    if (
      (thread.game_has_sexual_content && !profile?.show_sexual_content) ||
      !visibleIn(thread, hidden)(thread)
    ) {
      throw AppError.notFound("Thread");
    }
    return { thread, hidden, profile };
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

  /** Tells everyone a new message concerns: those it answers, and those
   *  following the thread. */
  const tellPeople = async (
    userId: string,
    thread: ThreadCardRow,
    row: MessageCardRow,
    answered: MessageCardRow | null,
  ): Promise<void> => {
    const threadId = thread.id;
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
    if (row.parent_id !== null) {
      const [parent, replies] = await Promise.all([
        repo.findMessage(row.parent_id),
        repo.listReplies(threadId, [row.parent_id]),
      ]);
      for (const m of [parent, ...replies]) {
        if (m && !m.deleted_at) hear(m.author_id, "conversation");
      }
    }

    const excerpt = toExcerpt(row.body as RichTextDoc, 140, {
      hideSpoilers: true,
    });
    // Everyone else following it, counted into one row each.
    const others =
      thread.subject_kind === "patch_notes"
        ? []
        : (await repo.followers(threadId)).filter(
            (follower) => follower !== userId && !reasons.has(follower),
          );
    // Nobody hears about a thread they'd find missing, its author being
    // someone they blocked or were blocked by.
    const apart = await hiddenFor(thread.author_id ?? undefined);
    // So a push or an email can stay quiet for anyone who hasn't chosen to
    // see adult games.
    const adult = thread.game_has_sexual_content ? { adult: true } : {};
    await inBatches([
      ...[...reasons]
        .filter(([recipient]) => !apart.has(recipient))
        .map(
          ([recipient, reason]) =>
            () =>
              notifications.raise({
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
                  ...adult,
                },
              }),
        ),
      ...others
        .filter((follower) => !apart.has(follower))
        .map(
          (follower) => () =>
            notifications.bumpFollowedThread(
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
                ...adult,
              },
              userId,
            ),
        ),
    ]);
  };

  /** Where to read from: the message named, or the one it answers. Null for
   *  one that isn't in this thread, which reads from the start. A deleted
   *  one still marks its place. */
  const placeOf = async (
    threadId: number,
    messageId: number | undefined,
  ): Promise<MessageCardRow | null> => {
    if (messageId === undefined) return null;
    const message = await repo.findMessage(messageId);
    if (!message || message.thread_id !== threadId) return null;
    return message.parent_id === null
      ? message
      : await repo.findMessage(message.parent_id);
  };

  /** Top-level rows from a place, oldest first, and where to go on from at
   *  each end. The cursors come from what was read, not from what the viewer
   *  may see, so a run of hidden messages never looks like the end. */
  const readPart = async (
    threadId: number,
    place: MessageCardRow | null,
    { side, limit }: { side: "after" | "before" | "around"; limit: number },
  ) => {
    const from = place ?? undefined;
    // One more than wanted on each side says whether there is more.
    const [earlier, later] = await Promise.all([
      side !== "after"
        ? repo.listTopLevel(threadId, {
            direction: "before",
            place: from,
            limit: limit + 1,
          })
        : [],
      side !== "before"
        ? repo.listTopLevel(threadId, {
            direction: "after",
            place: from,
            inclusive: side === "around",
            limit: limit + 1,
          })
        : [],
    ]);
    // A few above the one named, so it doesn't open without its context, and
    // more where too little follows it to fill the part.
    const above = Math.min(
      earlier.length,
      Math.max(limit - later.length, Math.min(CONTEXT_ABOVE, limit - 1)),
    );
    const below = limit - above;
    const rows = [
      ...earlier.slice(0, above).reverse(),
      ...later.slice(0, below),
    ];
    // What a part was asked from is itself more in that direction.
    const moreAbove =
      side === "after" ? !!place && !place.is_opening : earlier.length > above;
    const moreBelow = side === "before" || later.length > below;
    return {
      rows,
      previousBefore: moreAbove ? (rows[0]?.id ?? null) : null,
      nextAfter: moreBelow ? (rows.at(-1)?.id ?? null) : null,
    };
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
      const shown = rows.filter(visibleTo(hidden));
      const [cards, openings] = await Promise.all([
        cardsOf(shown, hidden),
        repo.openings(shown.map((row) => row.id)),
      ]);
      return paginate(
        cards.map((card) => {
          const body = openings.get(card.id);
          return body
            ? {
                ...card,
                excerpt: toExcerpt(body as RichTextDoc, EXCERPT_MAX, {
                  hideSpoilers: true,
                }),
              }
            : card;
        }),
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
      const [cards, about] = await Promise.all([
        cardsOf(rows, hidden),
        games.findByIds(rows.flatMap((row) => row.game_id ?? [])),
      ]);
      const gameOf = new Map(about.map((game) => [game.id, game]));
      return Promise.all(
        cards.map(async (card, index) => ({
          ...card,
          subject: withArtFacts(card.subject, gameOf),
          rank: index + 1,
          activity: await repo.threadActivity(card.id),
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
      const hidden = await hiddenFor(viewerId);
      const shown = rows.filter(visibleTo(hidden));
      if (hidden.size === 0) return shown.map(toLatestReply);
      // Someone else's reply still names the thread, which may be theirs.
      const threads = await Promise.all(
        shown.map((row) => repo.findThread(row.thread_id)),
      );
      return shown
        .filter((_, i) => threads[i] && visibleTo(hidden)(threads[i]))
        .map(toLatestReply);
    },

    async memberReplies(
      { username, ...pagination }: MemberReplyQuery,
      viewerId?: string,
    ): Promise<Paginated<MemberReply>> {
      // Part of their profile, so theirs to hide.
      const author = await gate(username, viewerId);
      const hidden = await hiddenFor(viewerId);
      const { rows, threads, total } = await repo.listMemberReplies({
        authorId: author.id,
        hidden,
        showSexualContent: await canSeeExplicit(viewerId),
        ...toRange(pagination),
      });
      const cards = new Map(
        (await cardsOf(threads, hidden)).map((card) => [card.id, card]),
      );
      return paginate(
        rows.flatMap((row) => {
          const thread = cards.get(row.thread_id);
          return thread ? [toMemberReply(row, thread)] : [];
        }),
        pagination,
        total,
      );
    },

    async patchNotes(): Promise<PatchNotesSummary> {
      const thread = await repo.findPatchNotes();
      if (!thread) throw AppError.notFound("Patch notes");

      const latest = await repo.latestTopLevel(thread.id);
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
      const { thread, hidden, profile } = await requireVisibleThread(
        threadId,
        viewerId,
      );
      const [messages, following] = await Promise.all([
        repo.listMessages(threadId),
        viewerId ? repo.isFollowing(viewerId, threadId) : false,
        // Opening it is looking: its replies start counting again from here.
        viewerId &&
          notifications.markReadByKey(viewerId, followedThreadKey(threadId)),
      ]);
      const rows = messages.filter(visibleIn(thread, hidden));
      const viewer = await viewerFor(viewerId, thread, rows, {
        hidden,
        profile,
      });
      return {
        thread: (await cardsOf([thread], hidden))[0]!,
        messages: buildMessageTree(rows, viewer),
        canPost: viewer.isPatchNotes ? viewer.isAdmin : true,
        canDeleteThread: viewer.isAdmin && !viewer.isPatchNotes,
        following,
      };
    },

    /** Part of a thread: some of its top-level messages, each with all its
     *  replies, and the opening message. The patch notes come whole, as
     *  their page draws every release at once. */
    async getThreadPage(
      threadId: number,
      { limit, after, before, around }: ThreadPageQuery & { limit: number },
      viewerId?: string,
    ): Promise<ThreadDetail> {
      const { thread, hidden, profile } = await requireVisibleThread(
        threadId,
        viewerId,
      );
      if (thread.subject_kind === "patch_notes") {
        return {
          ...(await this.getThread(threadId, viewerId)),
          nextAfter: null,
          previousBefore: null,
        };
      }

      const further = after !== undefined || before !== undefined;
      const [opening, place, following] = await Promise.all([
        repo.findOpening(threadId),
        placeOf(threadId, after ?? before ?? around),
        viewerId ? repo.isFollowing(viewerId, threadId) : false,
        // Opening it is looking; scrolling on through it isn't news.
        viewerId &&
          !further &&
          notifications.markReadByKey(viewerId, followedThreadKey(threadId)),
      ]);

      const part = await readPart(threadId, place, {
        limit,
        side: !place
          ? "after"
          : after !== undefined
            ? "after"
            : before !== undefined
              ? "before"
              : "around",
      });
      const visible = visibleTo(hidden);
      // Someone hidden takes the answers to them along, as in a whole thread.
      const shown = part.rows.filter(visible);
      const replies = (
        await repo.listReplies(
          threadId,
          shown.map((row) => row.id),
        )
      ).filter(visible);
      const rows = [...(opening ? [opening] : []), ...shown, ...replies];
      const viewer = await viewerFor(viewerId, thread, rows, {
        hidden,
        profile,
      });
      return {
        thread: (await cardsOf([thread], hidden))[0]!,
        messages: buildMessageTree(rows, viewer),
        canPost: true,
        canDeleteThread: viewer.isAdmin,
        following,
        nextAfter: part.nextAfter,
        previousBefore: part.previousBefore,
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
      const { thread, hidden, profile } = await requireVisibleThread(
        threadId,
        userId,
      );

      if (thread.subject_kind === "patch_notes") {
        assertAdmin(profile);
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
          !visibleTo(hidden)(parent)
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

      if (thread.subject_kind !== "patch_notes") {
        await repo.follow(userId, threadId);
      }
      /* After the answer: the message is saved, so nobody waits on a busy
         thread's followers, and one that fails can't have it posted twice. */
      defer(tellPeople(userId, thread, row, answered));
      return messageFor(userId, row);
    },

    /** Follows a thread or stops, from the thread itself. */
    async setFollowing(
      userId: string,
      threadId: number,
      following: boolean,
    ): Promise<void> {
      const { thread } = await requireVisibleThread(threadId, userId);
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
      const { thread: within, hidden } = await requireVisibleThread(
        message.thread_id,
        userId,
      );
      if (!visibleIn(within, hidden)(message)) {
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
