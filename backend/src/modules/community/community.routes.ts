import express, { Router, type RequestHandler } from "express";
import { z } from "zod";
import {
  COMMUNITY_IMAGE_MAX_BYTES,
  UPLOAD_IMAGE_MIMES,
  CreateMessageInputSchema,
  CreateThreadInputSchema,
  MemberReplyQuerySchema,
  MessageIdParamSchema,
  ThreadIdParamSchema,
  ThreadListQuerySchema,
  ThreadPageQuerySchema,
  UpdateMessageInputSchema,
  PatchNoteSchema,
  type PatchNote,
  type CreateMessageInput,
  type CreateThreadInput,
  type MemberReplyQuery,
  type ThreadListQuery,
  type ThreadPageQuery,
  type UpdateMessageInput,
  ReactBodySchema,
  FollowThreadSchema,
} from "@playrates/shared";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../lib/AppError.js";
import { perMinute } from "../../lib/rateLimit.js";
import type { CommunityService } from "./community.service.js";

interface Deps {
  service: CommunityService;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}

const callerId = (req: Parameters<RequestHandler>[0]): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

const TrendingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(10).default(3),
});

const SidebarQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(10).default(5),
});

// Same shape as the avatar upload: one already-compressed image, raw bytes.
const imageBody = express.raw({
  type: [...UPLOAD_IMAGE_MIMES],
  limit: COMMUNITY_IMAGE_MAX_BYTES,
});

/** Mounted at /community. */
export const createCommunityRouter = ({
  service,
  requireAuth,
  optionalAuth,
}: Deps): Router => {
  const router = Router();
  const imageLimiter = perMinute("community-image", 20);
  // Posting is cheap for us and expensive for everyone reading.
  const postLimiter = perMinute("community-post", 20);

  router.get(
    "/threads",
    optionalAuth,
    validate({ query: ThreadListQuerySchema }),
    async (req, res) => {
      const query = req.valid!.query as ThreadListQuery;
      res.json(await service.listThreads(query, req.auth?.userId));
    },
  );

  router.get(
    "/trending",
    optionalAuth,
    validate({ query: TrendingQuerySchema }),
    async (req, res) => {
      const { limit } = req.valid!.query as { limit: number };
      res.json(await service.trending(limit, req.auth?.userId));
    },
  );

  router.get(
    "/games",
    optionalAuth,
    validate({ query: SidebarQuerySchema }),
    async (req, res) => {
      const { limit } = req.valid!.query as { limit: number };
      res.json(await service.talkedAboutGames(limit, req.auth?.userId));
    },
  );

  router.get(
    "/latest",
    optionalAuth,
    validate({ query: SidebarQuerySchema }),
    async (req, res) => {
      const { limit } = req.valid!.query as { limit: number };
      res.json(await service.latestReplies(limit, req.auth?.userId));
    },
  );

  router.get(
    "/replies",
    optionalAuth,
    validate({ query: MemberReplyQuerySchema }),
    async (req, res) => {
      const query = req.valid!.query as MemberReplyQuery;
      res.json(await service.memberReplies(query, req.auth?.userId));
    },
  );

  router.get("/patch-notes", async (_req, res) => {
    res.json(await service.patchNotes());
  });

  router.post(
    "/threads",
    requireAuth,
    postLimiter,
    validate({ body: CreateThreadInputSchema }),
    async (req, res) => {
      const input = req.valid!.body as CreateThreadInput;
      res.status(201).json(await service.createThread(callerId(req), input));
    },
  );

  router.get(
    "/threads/:threadId",
    optionalAuth,
    validate({ params: ThreadIdParamSchema, query: ThreadPageQuerySchema }),
    async (req, res) => {
      const { threadId } = req.valid!.params as { threadId: number };
      const { limit, ...from } = req.valid!.query as ThreadPageQuery;
      const viewerId = req.auth?.userId;
      res.json(
        limit === undefined
          ? await service.getThread(threadId, viewerId)
          : await service.getThreadPage(threadId, { ...from, limit }, viewerId),
      );
    },
  );

  router.delete(
    "/threads/:threadId",
    requireAuth,
    validate({ params: ThreadIdParamSchema }),
    async (req, res) => {
      const { threadId } = req.valid!.params as { threadId: number };
      await service.deleteThread(callerId(req), threadId);
      res.status(204).end();
    },
  );

  router.put(
    "/threads/:threadId/follow",
    requireAuth,
    validate({ params: ThreadIdParamSchema, body: FollowThreadSchema }),
    async (req, res) => {
      const { threadId } = req.valid!.params as { threadId: number };
      const { following } = req.valid!.body as { following: boolean };
      await service.setFollowing(callerId(req), threadId, following);
      res.json({ following });
    },
  );

  router.post(
    "/threads/:threadId/messages",
    requireAuth,
    postLimiter,
    validate({ params: ThreadIdParamSchema, body: CreateMessageInputSchema }),
    async (req, res) => {
      const { threadId } = req.valid!.params as { threadId: number };
      const input = req.valid!.body as CreateMessageInput;
      res
        .status(201)
        .json(await service.postMessage(callerId(req), threadId, input));
    },
  );

  router.patch(
    "/messages/:messageId",
    requireAuth,
    validate({ params: MessageIdParamSchema, body: UpdateMessageInputSchema }),
    async (req, res) => {
      const { messageId } = req.valid!.params as { messageId: number };
      const { body } = req.valid!.body as UpdateMessageInput;
      res.json(await service.editMessage(callerId(req), messageId, body));
    },
  );

  // Admins only, which the service checks.
  router.post(
    "/patch-notes",
    requireAuth,
    validate({ body: PatchNoteSchema }),
    async (req, res) => {
      const note = req.valid!.body as PatchNote;
      res.status(201).json(await service.postPatchNote(callerId(req), note));
    },
  );

  router.put(
    "/patch-notes/:messageId",
    requireAuth,
    validate({ params: MessageIdParamSchema, body: PatchNoteSchema }),
    async (req, res) => {
      const { messageId } = req.valid!.params as { messageId: number };
      const note = req.valid!.body as PatchNote;
      res.json(await service.editPatchNote(callerId(req), messageId, note));
    },
  );

  router.delete(
    "/messages/:messageId",
    requireAuth,
    validate({ params: MessageIdParamSchema }),
    async (req, res) => {
      const { messageId } = req.valid!.params as { messageId: number };
      await service.deleteMessage(callerId(req), messageId);
      res.status(204).end();
    },
  );

  router.post(
    "/messages/:messageId/vote",
    requireAuth,
    validate({ params: MessageIdParamSchema, body: ReactBodySchema }),
    async (req, res) => {
      const { messageId } = req.valid!.params as { messageId: number };
      const { reaction } = req.valid!.body as { reaction: string };
      res.json(await service.toggleVote(callerId(req), messageId, reaction));
    },
  );

  router.post(
    "/images",
    requireAuth,
    imageLimiter,
    imageBody,
    async (req, res) => {
      // express.raw leaves an empty object where the type did not match.
      const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      res.status(201).json(await service.uploadImage(callerId(req), body));
    },
  );

  return router;
};
