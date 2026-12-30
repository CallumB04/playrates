import {
  WELCOME_STEPS,
  type AdminOnboarding,
  type AdminOnboardingPath,
  type AdminRange,
  type AdminWelcome,
  type AdminWelcomePath,
  type OnboardingAim,
  type WelcomeEvent,
  type WelcomeStep,
} from "@playrates/shared";
import { rangeWindow } from "../admin/admin.mapper.js";
import { toAccent } from "../profiles/profiles.mapper.js";
import type {
  AdminOnboardingRow,
  WelcomeRepository,
} from "./welcome.repository.js";

const toPoints = (
  steps: NonNullable<AdminOnboardingRow["journeys"]["everyone"]>,
) =>
  steps.map(({ step, passed, skipped, nothing_to_ask }) => ({
    step,
    passed,
    skipped,
    nothingToAsk: nothing_to_ask,
  }));

const isOldStep = (step: string): step is WelcomeStep =>
  WELCOME_STEPS.some((s) => s === step);

export const createWelcomeService = (
  repo: WelcomeRepository,
  now = () => new Date(),
) => ({
  record: (userId: string, event: WelcomeEvent): Promise<void> =>
    repo.record(userId, event),

  async progress(range: AdminRange): Promise<AdminWelcome> {
    const { from, to } = rangeWindow(range, now());
    const { stuck, steps, logged_early, ...rest } = await repo.progress(
      from,
      to,
    );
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

  async onboarding(range: AdminRange): Promise<AdminOnboarding> {
    const { from, to } = rangeWindow(range, now());
    const { typical_seconds, results, journeys, ...rest } =
      await repo.onboarding(from, to);
    return {
      range,
      ...rest,
      typicalSeconds: typical_seconds,
      results: results.map((r) => ({
        answer: r.answer,
        joined: r.joined,
        finished: r.finished,
        dayOne: { of: r.day_due, games: r.day_games, three: r.day_three },
        backWeek: { back: r.back_week, of: r.week_due },
        backMonth: { back: r.back_month, of: r.month_due },
      })),
      journeys: Object.fromEntries(
        Object.entries(journeys).map(([route, steps]) => [
          route as "everyone" | OnboardingAim,
          toPoints(steps),
        ]),
      ),
    };
  },

  async path(userId: string): Promise<AdminOnboardingPath | null> {
    const row = await repo.path(userId);
    return (
      row && {
        joinedAt: row.joined_at,
        confirmedAt: row.confirmed_at,
        usernameAt: row.username_at,
        finishedAt: row.finished_at,
        firstLogAt: row.first_log_at,
        aim: row.aim,
        firstAim: row.first_aim,
        aimAt: row.aim_at,
        events: row.events.map(({ detail, ...event }) => ({
          ...event,
          ...(detail && { detail }),
        })),
        errors: row.errors,
      }
    );
  },

  /** For an admin tab from before the new onboarding, which only has words
   *  for the old welcome's steps. */
  async oldPath(userId: string): Promise<AdminWelcomePath | null> {
    const path = await this.path(userId);
    return (
      path && { ...path, events: path.events.filter((e) => isOldStep(e.step)) }
    );
  },
});

export type WelcomeService = ReturnType<typeof createWelcomeService>;
