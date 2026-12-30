import { createHash } from "node:crypto";
import { SITE_ORIGIN } from "@playrates/shared";

/** Which version of a card a link asks for: whatever the card shows, as a
 *  short hash, so a change draws it afresh and nothing else does. "v2" is
 *  the drawing's own, raised when every card should be drawn again. */
export const cardVersion = (...shown: unknown[]): string =>
  createHash("sha1")
    .update(JSON.stringify(["v2", ...shown]))
    .digest("hex")
    .slice(0, 12);

const at = (path: string, version: string) =>
  `${SITE_ORIGIN}/api/v1/share/${path}.jpg?v=${version}`;

export const shareImageUrl = {
  game: (id: number, v: string) => at(`game/${id}`, v),
  review: (id: number, v: string) => at(`review/${id}`, v),
  profile: (username: string, v: string) =>
    at(`profile/${encodeURIComponent(username)}`, v),
  list: (id: number, v: string) => at(`list/${id}`, v),
  hub: (path: string, v: string) => at(`hub/${path}`, v),
  events: (v: string) => at("events", v),
  event: (slug: string, v: string) => at(`event/${slug}`, v),
  topic: (topic: string, v: string) => at(`topic/${topic}`, v),
};
