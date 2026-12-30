import { describe, expect, it } from "vitest";
import type { Db } from "../../src/config/supabase.js";
import { createAccountExportRepository } from "../../src/modules/profiles/accountExport.repository.js";

/** A database whose every table holds one row, saying which it is. */
const db = {
  from: (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      or: () => query,
      order: () => query,
      range: async () => ({
        data: [{ table, id: 1, endpoint: "https://push.example/a" }],
        error: null,
      }),
    };
    return query;
  },
} as unknown as Db;

describe("the account export", () => {
  it("files every table's rows under that table's own name", async () => {
    const data = await createAccountExportRepository(db).collect("someone");
    const tableOf = (rows: unknown) =>
      (rows as { table: string }[]).map((r) => r.table);

    expect({
      onboarding: tableOf(data.onboarding),
      followUps: tableOf(data.followUps),
      gaming25Plays: tableOf(data.gaming25Plays),
      gaming25Asks: tableOf(data.gaming25Asks),
      wrappedShares: tableOf(data.wrappedShares),
      awardPicks: tableOf(data.awardPicks),
      xpEvents: tableOf(data.xpEvents),
      taskSwaps: tableOf(data.taskSwaps),
      emailsSent: tableOf(data.emailsSent),
      emailDeliveries: tableOf(data.emailDeliveries),
    }).toEqual({
      onboarding: ["onboardings"],
      followUps: ["follow_ups"],
      gaming25Plays: ["gaming_25_plays"],
      gaming25Asks: ["gaming_25_asks"],
      wrappedShares: ["wrapped_shares"],
      awardPicks: ["award_picks"],
      xpEvents: ["xp_events"],
      taskSwaps: ["task_swaps"],
      emailsSent: ["email_log"],
      emailDeliveries: ["email_messages"],
    });
    expect(data.pushDevices[0]?.endpoint_host).toBe("push.example");
  });
});
