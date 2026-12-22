import { Router } from "express";
import type { WrappedReady } from "./wrapped.ready.js";

/** Mounted at /admin/wrapped, behind the admin gate: where the year's
 *  Wrapped stands, and the button that publishes it. */
export const createAdminWrappedRouter = ({
  ready,
}: {
  ready: Pick<WrappedReady, "publish" | "status" | "audience">;
}): Router => {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await ready.status());
  });

  router.get("/audience", async (_req, res) => {
    res.json(await ready.audience());
  });

  router.post("/publish", async (_req, res) => {
    res.json(await ready.publish());
  });

  return router;
};
