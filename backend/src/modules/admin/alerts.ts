import type { ErrorSink } from "../../config/errorSink.js";
import type { Logger } from "../../lib/logger.js";
import type { EmailSender } from "../email/email.sender.js";
import type { EmailRepository } from "../email/email.repository.js";
import { alertEmail } from "../email/email.templates.js";
import type { AdminRepository } from "./admin.repository.js";

export type ErrorKind = "server" | "client";

/** A part of a scheduled job that threw, and what it threw. */
export interface JobFailure {
  part: string;
  error: unknown;
}

/** Tells the admins, by email, about trouble nobody would otherwise see
 *  until they next opened Health. Never throws: it runs where something
 *  has already gone wrong. */
export interface Alerts {
  jobFailed(job: JobName, failures: JobFailure[]): Promise<void>;
  /** After an error is kept: says so, once, when they are coming fast. */
  errorRecorded(kind: ErrorKind): Promise<void>;
}

const HOUR_MS = 3_600_000;

/* In an hour. A broken deploy shows as a crash on every page view, so
   browsers get more room than the API, whose 5xx are rarer. */
export const SPIKE_AT: Record<ErrorKind, number> = { server: 10, client: 25 };
// Once an alert has gone, the next waits this long: one email per incident.
const QUIET_MS = 6 * HOUR_MS;
// Counting on every error would double the load while errors pour in.
const CHECK_EVERY_MS = 60_000;

export const JOB_NAMES = {
  trending: "The trending games job",
  releases: "The release dates job",
  "times-to-beat": "The times to beat job",
  audience: "The news audience job",
  nudges: "The reminders job",
  wrapped: "The Wrapped job",
  tidy: "The tidy-up job",
} as const;

export type JobName = keyof typeof JOB_NAMES;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const createAlerts = ({
  admin,
  emails,
  sender,
  site,
  logger,
  record = async () => undefined,
  now = () => Date.now(),
}: {
  admin: Pick<
    AdminRepository,
    "adminIds" | "errorCount" | "getSetting" | "setSetting"
  >;
  emails: Pick<EmailRepository, "memberEmails" | "logMessages">;
  sender: EmailSender;
  site: string;
  logger: Logger;
  /** Where a failed part is kept, so it shows on Health: the parts are
   *  caught, so the error handler never sees them. */
  record?: ErrorSink;
  now?: () => number;
}): Alerts => {
  const lastChecked: Record<ErrorKind, number> = { server: 0, client: 0 };

  const send = async (
    content: Parameters<typeof alertEmail>[0],
  ): Promise<void> => {
    const ids = await admin.adminIds();
    if (ids.length === 0) return;
    const rendered = alertEmail(content, site);
    const recipients = await emails.memberEmails(ids);
    const sent = await sender.send(
      recipients.map(({ email }) => ({ to: email, ...rendered })),
    );
    await emails
      .logMessages(
        recipients.map(({ id, email }, i) => ({
          userId: id,
          to: email,
          kind: "admin_alert",
          subject: rendered.subject,
          status: "sent",
          resendId: sent[i] ?? null,
        })),
      )
      .catch((error: unknown) =>
        logger.warn({ err: error }, "alerts: recipients not logged"),
      );
  };

  return {
    async jobFailed(job, failures) {
      if (failures.length === 0) return;
      for (const { part, error } of failures) {
        await record({
          status: 500,
          code: "job_failed",
          method: "CRON",
          path: `/cron/${job}`,
          message: `${JOB_NAMES[job]}, ${part}: ${messageOf(error)}`,
          requestId: null,
          userId: null,
          stack: error instanceof Error ? (error.stack ?? null) : null,
        });
      }
      try {
        await send({
          kind: "job",
          job: JOB_NAMES[job],
          failures: failures.map((f) => ({
            part: f.part,
            message: messageOf(f.error),
          })),
        });
      } catch (error) {
        logger.error({ err: error, job }, "alerts: job failure email failed");
      }
    },

    async errorRecorded(kind) {
      const at = now();
      if (at - lastChecked[kind] < CHECK_EVERY_MS) return;
      lastChecked[kind] = at;
      try {
        const count = await admin.errorCount(
          kind,
          new Date(at - HOUR_MS).toISOString(),
        );
        if (count < SPIKE_AT[kind]) return;

        // Shared across instances, so a spike seen by several sends once.
        const key = `alert:spike:${kind}`;
        const last = await admin.getSetting<string>(key);
        if (last && at - Date.parse(last) < QUIET_MS) return;
        await admin.setSetting(key, new Date(at).toISOString());

        await send({ kind: "spike", errors: kind, count });
      } catch (error) {
        logger.error({ err: error, kind }, "alerts: spike check failed");
      }
    },
  };
};

export const noopAlerts: Alerts = {
  async jobFailed() {},
  async errorRecorded() {},
};
