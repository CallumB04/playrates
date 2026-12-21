import { Router } from "express";
import type { WrappedReady } from "./wrapped.ready.js";

/** Mounted at /admin/wrapped, behind the admin gate: where the year's
 *  Wrapped stands, and the button that sends it. */
export const createAdminWrappedRouter = ({
  ready,
}: {
  ready: Pick<WrappedReady, "send" | "status">;
}): Router => {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await ready.status());
  });

  router.post("/send", async (_req, res) => {
    res.json(await ready.send());
  });

  return router;
};
