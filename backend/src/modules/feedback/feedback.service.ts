import {
  FEEDBACK_PER_DAY,
  type AdminFeedback,
  type AdminFeedbackQuery,
  type CreateFeedbackSchema,
  type FeedbackKind,
  type FeedbackSummary,
  type Paginated,
} from "@playrates/shared";
import type { z } from "zod";
import { AppError } from "../../lib/AppError.js";
import { paginate } from "../../lib/pagination.js";
import { toAccent } from "../profiles/profiles.mapper.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import type { EmailRepository } from "../email/email.repository.js";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import type {
  FeedbackRepository,
  FeedbackWithSender,
} from "./feedback.repository.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const toFeedback = (
  row: FeedbackWithSender,
  emails: Map<string, string>,
): AdminFeedback => ({
  id: row.id,
  from: {
    username: row.profiles.username,
    avatarUrl: row.profiles.avatar_url,
    accent: toAccent(row.profiles.accent),
    email: emails.get(row.user_id) ?? null,
  },
  rating: row.rating,
  kind: row.kind as FeedbackKind | null,
  message: row.message,
  page: row.page,
  createdAt: row.created_at,
  readAt: row.read_at,
});

export const createFeedbackService = ({
  repo,
  profiles,
  addresses,
  notifications,
  sent,
}: {
  repo: FeedbackRepository;
  profiles: Pick<ProfilesRepository, "findById">;
  addresses: Pick<EmailRepository, "memberEmails">;
  notifications: Pick<NotificationsRepository, "raiseOnce">;
  /** Tells the admins, after the response. */
  sent: (username: string) => void;
}) => ({
  async create(
    userId: string,
    input: z.output<typeof CreateFeedbackSchema>,
    now = new Date(),
  ): Promise<void> {
    const since = new Date(now.getTime() - DAY_MS).toISOString();
    if ((await repo.countSince(userId, since)) >= FEEDBACK_PER_DAY) {
      throw AppError.rateLimited(
        "That’s all the feedback you can send today. Try again tomorrow.",
      );
    }
    const profile = await profiles.findById(userId);
    if (!profile) throw AppError.notFound("Profile");
    const message = input.message ?? null;
    await repo.create({
      user_id: userId,
      rating: input.rating ?? null,
      // Without a message there's nothing for it to be the kind of.
      kind: message === null ? null : input.kind,
      message,
      page: input.page ?? null,
    });
    sent(profile.username);
  },

  async list(query: AdminFeedbackQuery): Promise<Paginated<AdminFeedback>> {
    const { rows, total } = await repo.list(query);
    const senders = [...new Set(rows.map((r) => r.user_id))];
    const emails = new Map(
      senders.length > 0
        ? (await addresses.memberEmails(senders)).map((m) => [m.id, m.email])
        : [],
    );
    return paginate(
      rows.map((row) => toFeedback(row, emails)),
      query,
      total,
    );
  },

  /**
   * Asks everyone who has reached the point of having a view, once ever.
   * Raised before it's remembered: a run that stops between the two asks
   * nobody twice, as the notification is keyed as well.
   */
  async ask(now = new Date()): Promise<{ asked: number }> {
    const userIds = await repo.toAsk(now.toISOString());
    if (userIds.length === 0) return { asked: 0 };
    const raised = await notifications.raiseOnce(
      userIds.map((userId) => ({
        userId,
        kind: "feedback_ask" as const,
        data: {},
        dedupeKey: "feedback_ask",
      })),
    );
    await repo.markAsked(userIds);
    return { asked: raised.length };
  },

  summary: (): Promise<FeedbackSummary> => repo.summary(),

  async mark(id: number, read: boolean): Promise<void> {
    if (!(await repo.setRead(id, read ? new Date().toISOString() : null)))
      throw AppError.notFound("Feedback");
  },
});

export type FeedbackService = ReturnType<typeof createFeedbackService>;
