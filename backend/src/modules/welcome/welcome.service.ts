import type {
  AdminRange,
  AdminWelcome,
  AdminWelcomePath,
  WelcomeEvent,
} from "@playrates/shared";
import { rangeWindow } from "../admin/admin.mapper.js";
import { toAccent } from "../profiles/profiles.mapper.js";
import type { WelcomeRepository } from "./welcome.repository.js";

export const createWelcomeService = (
  repo: WelcomeRepository,
  now = () => new Date(),
) => ({
  record: (userId: string, { step, action }: WelcomeEvent): Promise<void> =>
    repo.record(userId, step, action),

  async progress(range: AdminRange): Promise<AdminWelcome> {
    const { from, to } = rangeWindow(range, now());
    const { stuck, steps, logged_early, ...rest } = await repo.progress(from, to);
    return {
      range,
      ...rest,
      loggedEarly: logged_early,
      steps: steps.map((s) => ({
        step: s.step,
        reached: s.reached,
        skipped: s.skipped,
        stopped: s.stopped,
        passed: s.passed,
        passedSkipping: s.passed_skipping,
        nothingToAsk: s.nothing_to_ask,
        byImport: s.by_import,
      })),
      stuck: stuck.map((row) => ({
        person: {
          id: row.id,
          username: row.username,
          avatarUrl: row.avatar_url,
          accent: toAccent(row.accent),
        },
        step: row.step,
        joinedAt: row.joined_at,
      })),
    };
  },

  async path(userId: string): Promise<AdminWelcomePath | null> {
    const row = await repo.path(userId);
    return (
      row && {
        joinedAt: row.joined_at,
        confirmedAt: row.confirmed_at,
        usernameAt: row.username_at,
        finishedAt: row.finished_at,
        firstLogAt: row.first_log_at,
        events: row.events,
        errors: row.errors,
      }
    );
  },
});

export type WelcomeService = ReturnType<typeof createWelcomeService>;
