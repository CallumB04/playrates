import express, { Router, type RequestHandler } from "express";
import {
  AVATAR_MAX_BYTES,
  UPLOAD_IMAGE_MIMES,
  CheckUsernameSchema,
  PaginationSchema,
  SetProfileBackgroundSchema,
  UpdateProfileSchema,
  UsernameParamSchema,
} from "@playrates/shared";
import { z } from "zod";
import { perMinute } from "../../lib/rateLimit.js";
import { requireRecentSignIn } from "../../middleware/requireRecentSignIn.js";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../lib/AppError.js";
import type { ProfilesService } from "./profiles.service.js";

interface Deps {
  service: ProfilesService;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}

/** Every authenticated route has req.auth set by the time it runs. */
const callerId = (req: Parameters<RequestHandler>[0]): string => {
  const id = req.auth?.userId;
  if (!id) throw AppError.unauthorized();
  return id;
};

/* An avatar is the only route that takes bytes rather than JSON. A raw body
   parser is all it needs: the client sends one already-compressed image, so
   there is nothing for multipart to separate. The limit is the same one the
   service enforces, so an oversized body is dropped before it is buffered. */
const avatarBody = express.raw({
  type: [...UPLOAD_IMAGE_MIMES],
  limit: AVATAR_MAX_BYTES,
});

export const createProfilesRouter = ({
  service,
  requireAuth,
  optionalAuth,
}: Deps): Router => {
  const router = Router();
  // No upstream cost behind this one, but it is the only unauthenticated
  // route that reads a list of people, so it gets a ceiling of its own.
  const profileSearchLimiter = perMinute("profile-search", 30);
  // Re-encoding a picture is the most expensive thing a profile can ask
  // for, and it writes to storage.
  const avatarLimiter = perMinute("avatar", 10);
  const usernameCheckLimiter = perMinute("username-check", 30);
  // Reads every table the account touches.
  const exportLimiter = perMinute("export", 3);

  // "/me" and "/check-username" must come before "/:username", or they parse
  // as usernames.

  router.get("/me", requireAuth, async (req, res) => {
    res.json(await service.getById(callerId(req)));
  });

  router.patch(
    "/me",
    requireAuth,
    validate({ body: UpdateProfileSchema }),
    async (req, res) => {
      const input = req.valid!.body as z.infer<typeof UpdateProfileSchema>;
      res.json(await service.updateOwn(callerId(req), input));
    },
  );

  router.delete("/me", requireAuth, requireRecentSignIn, async (req, res) => {
    await service.deleteOwn(callerId(req));
    res.status(204).end();
  });

  router.get(
    "/me/export",
    requireAuth,
    requireRecentSignIn,
    exportLimiter,
    async (req, res) => {
      const data = await service.exportOwn(callerId(req));
      const day = data.exportedAt.slice(0, 10);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="playrates-${String(data.profile?.username ?? "account")}-${day}.json"`,
      );
      res.json(data);
    },
  );

  router.post(
    "/me/avatar",
    requireAuth,
    avatarLimiter,
    avatarBody,
    async (req, res) => {
      // express.raw leaves an empty object where the type did not match.
      const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      res.json(await service.setAvatar(callerId(req), body));
    },
  );

  router.delete("/me/avatar", requireAuth, async (req, res) => {
    res.json(await service.clearAvatar(callerId(req)));
  });

  router.put(
    "/me/background",
    requireAuth,
    validate({ body: SetProfileBackgroundSchema }),
    async (req, res) => {
      const input = req.valid!.body as z.infer<
        typeof SetProfileBackgroundSchema
      >;
      res.json(await service.setBackground(callerId(req), input));
    },
  );

  router.delete("/me/background", requireAuth, async (req, res) => {
    res.json(await service.clearBackground(callerId(req)));
  });

  router.post("/me/onboarded", requireAuth, async (req, res) => {
    res.json(await service.markOnboarded(callerId(req)));
  });

  router.post("/me/heartbeat", requireAuth, async (req, res) => {
    await service.heartbeat(callerId(req));
    res.status(204).end();
  });

  router.get(
    "/check-username",
    // Unauthenticated, and a yes or no on whether an account exists.
    usernameCheckLimiter,
    validate({ query: CheckUsernameSchema }),
    async (req, res) => {
      const { username } = req.valid!.query as z.infer<
        typeof CheckUsernameSchema
      >;
      res.json({ available: await service.isUsernameAvailable(username) });
    },
  );

  /* Open to anyone: a profile page is already public, so requiring a session
     to find one only meant the masthead could not offer people to a signed-out
     visitor. The term is required and rate limited, so this looks names up
     rather than handing out the whole directory. */
  router.get(
    "/",
    optionalAuth,
    profileSearchLimiter,
    validate({
      query: PaginationSchema.extend({
        search: z.string().trim().min(2).max(200),
      }),
    }),
    async (req, res) => {
      const { search, ...pagination } = req.valid!.query as {
        search: string;
        page: number;
        limit: number;
      };
      res.json(await service.search(search, pagination, req.auth?.userId));
    },
  );

  router.get(
    "/:username",
    optionalAuth,
    validate({ params: UsernameParamSchema }),
    async (req, res) => {
      const { username } = req.valid!.params as { username: string };
      res.json(await service.getByUsername(username, req.auth?.userId));
    },
  );

  return router;
};
