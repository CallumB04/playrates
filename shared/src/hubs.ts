/**
 * Pages of games chosen one way: a year's best, a genre, a platform, what's
 * coming, and games like one game. One definition for the page the app
 * draws and the head the server sends, so the two say the same.
 */
import type { GameSort } from "./schemas/game.js";
import { truncateDescription } from "./seo.js";

export type Hub =
  | { kind: "year"; year: number }
  | { kind: "genre"; slug: string; name: string }
  | { kind: "platform"; slug: string; name: string }
  | { kind: "upcoming" }
  | { kind: "similar"; gameId: number; title: string };

/** The first year a best-of page goes back to. */
export const HUB_FIRST_YEAR = 1980;

export const hubPath = (hub: Hub): string => {
  switch (hub.kind) {
    case "year":
      return `/games/best/${hub.year}`;
    case "genre":
      return `/games/genre/${hub.slug}`;
    case "platform":
      return `/games/platform/${hub.slug}`;
    case "upcoming":
      return "/games/upcoming";
    case "similar":
      return `/game/${hub.gameId}/similar`;
  }
};

export interface HubWords {
  /** On the page. */
  heading: string;
  /** Under the heading. */
  lead: string;
  /** A few lines more, for the hubs that have them. */
  intro?: string;
  /** The tab and search result, before the site's name. */
  title: string;
  /** Its place in a trail of breadcrumbs. */
  crumb: string;
  /** The search result's line. */
  description: string;
}

/** What a genre or platform hub says about itself, where a search for it
 *  wants more than a list. */
const HUB_INTROS: Record<string, string> = {
  "platform:linux":
    "Games with a Linux release of their own. Plenty more run through Proton on Steam and the Steam Deck; these are the native ones.",
  "platform:pc-game-pass":
    "Games on PC Game Pass, Microsoft’s subscription for Windows. Games come and go from it each month, so check before you download.",
  "genre:strategy":
    "Strategy games, from 4X and grand strategy to real-time and turn-based tactics.",
  "genre:moba":
    "MOBAs, the team battle arena games League of Legends and Dota 2 made famous.",
};

/**
 * A hub's words. `top` is the first few games it lists, named in the
 * search result's line where there are any: the server and the app pass
 * the same ones, so the two lines agree.
 */
export const hubWords = (hub: Hub, top: string[] = []): HubWords => {
  const named = top.slice(0, 3);
  switch (hub.kind) {
    case "year":
      return {
        heading: `The best games of ${hub.year}`,
        lead: `Released in ${hub.year}, ranked by the critics, with more weight on the games more people have played.`,
        title: `Best games of ${hub.year}, ranked`,
        crumb: `Best games of ${hub.year}`,
        description: truncateDescription(
          named.length > 0
            ? `The best games of ${hub.year}, ranked: ${named.join(", ")} and more, with ratings and reviews from players on PlayRates.`
            : `The best games of ${hub.year}, ranked by critics and players, with ratings and reviews from PlayRates members.`,
        ),
      };
    case "genre":
    case "platform":
      return {
        heading: `${hub.name} games`,
        lead: `The ${hub.name} games logged most on PlayRates.`,
        intro: HUB_INTROS[`${hub.kind}:${hub.slug}`],
        title: `${hub.name} games`,
        crumb: `${hub.name} games`,
        description: truncateDescription(
          named.length > 0
            ? `The ${hub.name} games played most on PlayRates: ${named.join(", ")} and more, with ratings and reviews from members.`
            : `The most logged ${hub.name} games on PlayRates, with ratings and reviews from members.`,
        ),
      };
    case "upcoming":
      return {
        heading: "Upcoming games",
        lead: "Still to come, soonest first.",
        title: "Upcoming games",
        crumb: "Upcoming games",
        description:
          "Games with a release date still to come, soonest first. Add them to your wishlist on PlayRates.",
      };
    case "similar":
      return {
        heading: `Games like ${hub.title}`,
        lead: `If you liked ${hub.title}, these are close to it.`,
        title: `Games like ${hub.title}`,
        crumb: `Games like ${hub.title}`,
        description: `Games like ${hub.title}, with ratings and reviews from PlayRates members.`,
      };
  }
};

/** The heading over a year's most played, beside its best. */
export const mostPlayedHeading = (year: number): string =>
  `Most played in ${year}`;

/** The library filters a hub lists, where it's a slice of the library.
 *  Games like one game come from its related games instead. */
export const hubFilters = (
  hub: Exclude<Hub, { kind: "similar" }>,
): {
  sort: GameSort;
  genre?: string;
  platform?: string;
  releasedAfter?: string;
  releasedBefore?: string;
} => {
  switch (hub.kind) {
    case "year":
      return {
        sort: "acclaimed",
        releasedAfter: `${hub.year}-01-01`,
        releasedBefore: `${hub.year}-12-31`,
      };
    case "genre":
      return { sort: "logged", genre: hub.slug };
    case "platform":
      return { sort: "logged", platform: hub.slug };
    case "upcoming":
      return { sort: "upcoming" };
  }
};

/** Whether a year has a best-of page: from HUB_FIRST_YEAR to this one. */
export const isHubYear = (year: number, now = new Date()): boolean =>
  Number.isInteger(year) &&
  year >= HUB_FIRST_YEAR &&
  year <= now.getUTCFullYear();
