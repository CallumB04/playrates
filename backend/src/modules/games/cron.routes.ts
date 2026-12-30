import { timingSafeEqual } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { AppError } from "../../lib/AppError.js";
import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import type { AdminRepository } from "../admin/admin.repository.js";
import type { Alerts, JobFailure, JobName } from "../admin/alerts.js";
import type { EmailService } from "../email/email.service.js";
import type { GiveawayService } from "../events/giveaway/giveaway.service.js";
import type { FeedbackService } from "../feedback/feedback.service.js";
import type { FollowUpsService } from "../followUps/followUps.service.js";
import type { FirstSteps } from "../onboarding/onboarding.firstSteps.js";
import type { OnboardingService } from "../onboarding/onboarding.service.js";
import type { ProgressService } from "../progress/progress.service.js";
import type { GamesRepository } from "./games.repository.js";
import { refreshTimesToBeat } from "./timeToBeat.js";
import { refreshTrending } from "./trending.js";
import { refreshUpcomingReleases } from "./releaseDates.js";
import { addSwitch2 } from "./switch2.js";

interface Deps {
  provider: GamesProvider;
  repo: GamesRepository;
  progress: Pick<ProgressService, "nudge">;
  feedback: Pick<FeedbackService, "ask">;
  followUps: Pick<FollowUpsService, "sayGameOut">;
  onboarding: Pick<OnboardingService, "refreshGames">;
  firstSteps: FirstSteps;
  emails: Pick<EmailService, "sendWishlistReleases" | "reconcileAudience">;
  giveaway: Pick<GiveawayService, "run">;
  admin: Pick<AdminRepository, "pruneOldRows" | "recordDatabaseSize">;
  alerts: Pick<Alerts, "jobFailed">;
  /** Vercel sends it as a bearer token on each scheduled call. Without
   *  one set, the jobs can't be run from outside at all. */
  secret: string | undefined;
}

/** Mounted at /cron: jobs Vercel runs on a schedule (see vercel.json). */
/* Constant time, so the response's timing says nothing about how much of a
   guess was right. */
const sameSecret = (given: string | undefined, expected: string): boolean => {
  const a = Buffer.from(given ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

export const createCronRouter = ({
  provider,
  repo,
  progress,
  feedback,
  followUps,
  onboarding,
  firstSteps,
  emails,
  giveaway,
  admin,
  alerts,
  secret,
}: Deps): Router => {
  const router = Router();

  /** One run of a job. A part that fails is noted and the rest go on; then
   *  the admins are told, and the answer is a 500, so it shows as failed in
   *  Vercel's list too. */
  const jobOf = (req: Request, res: Response, job: JobName) => {
    const failures: JobFailure[] = [];
    return {
      part: <T>(name: string, work: Promise<T>): Promise<T | null> =>
        work.catch((error: unknown) => {
          req.log?.error({ err: error }, `cron: ${name} failed`);
          failures.push({ part: name, error });
          return null;
        }),
      finish: async (done: Record<string, unknown>) => {
        await alerts.jobFailed(job, failures);
        res
          .status(failures.length > 0 ? 500 : 200)
          .json(
            failures.length > 0
              ? { ...done, failed: failures.map((f) => f.part) }
              : done,
          );
      },
    };
  };

  router.use((req, _res, next) => {
    if (
      !secret ||
      !sameSecret(req.header("authorization"), `Bearer ${secret}`)
    ) {
      throw AppError.notFound("Route");
    }
    next();
  });

  /* Each job is its own cron, so a slow or failing one leaves the others
     alone. Vercel can deliver a run twice or drop one, and never retries:
     whatever a job sends is claimed first, so twice sends once. */
  router.get("/trending", async (req, res) => {
    const { part, finish } = jobOf(req, res, "trending");
    const trending = await part(
      "Trending list",
      refreshTrending(provider, repo),
    );
    // Once trending has moved, so tomorrow's newcomers get today's games.
    const onboardingGames = await part(
      "Games for onboarding",
      onboarding.refreshGames(),
    );
    await finish({ ...trending, onboardingGames });
  });

  router.get("/releases", async (req, res) => {
    const { part, finish } = jobOf(req, res, "releases");
    // Before the wishlist emails, so they go by the dates as they stand.
    const releases = await part(
      "Upcoming release dates",
      refreshUpcomingReleases(provider, repo),
    );
    const switch2 = await part(
      "Games new to Switch 2",
      addSwitch2(provider, repo, new Date()),
    );
    const day = new Date().toISOString().slice(0, 10);
    const wishlist = await part(
      "Wishlist release emails",
      emails.sendWishlistReleases(day),
    );
    await finish({ ...releases, switch2, wishlist });
  });

  router.get("/times-to-beat", async (req, res) => {
    const { part, finish } = jobOf(req, res, "times-to-beat");
    const timesToBeat = await part(
      "Times to beat",
      refreshTimesToBeat(provider, repo),
    );
    await finish({ ...timesToBeat });
  });

  router.get("/audience", async (req, res) => {
    const { part, finish } = jobOf(req, res, "audience");
    // Inside the function's 300 seconds, with room to answer.
    const audience = await part(
      "News audience sync",
      emails.reconcileAudience({ limit: 400, deadline: Date.now() + 240_000 }),
    );
    await finish({ audience });
  });

  // Streaks about to go and tasks about to end, in the bell once a day,
  // the one time a member is asked what they think, a game out today, and
  // what follows someone through their first four weeks. That goes last, as
  // it leaves alone anyone who has had one of the others today.
  router.get("/nudges", async (req, res) => {
    const { part, finish } = jobOf(req, res, "nudges");
    const nudged = await part("Streak and task reminders", progress.nudge());
    const asked = await part("Asking for feedback", feedback.ask());
    const out = await part("Games out today", followUps.sayGameOut());
    const steps = await part("First four weeks", firstSteps.nudge());
    await finish({
      ...nudged,
      ...asked,
      ...out,
      ...steps,
    });
  });

  // Hourly, so a draw at eight is told at eight. Nothing to do, and nearly
  // free, while there's no giveaway.
  router.get("/giveaway", async (req, res) => {
    const { part, finish } = jobOf(req, res, "giveaway");
    const said = await part("The giveaway", giveaway.run());
    await finish({ ...said });
  });

  router.get("/tidy", async (req, res) => {
    const { part, finish } = jobOf(req, res, "tidy");
    const pruned = await part("Tidying old logs", admin.pruneOldRows());
    const totals = await part("Catalogue totals", repo.refreshTotals());
    // After the tidying, so what's kept is the size it left.
    const databaseBytes = await part(
      "Database size",
      admin.recordDatabaseSize(),
    );
    await finish({ pruned, totals, databaseBytes });
  });

  return router;
};
