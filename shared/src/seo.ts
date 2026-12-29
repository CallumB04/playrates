/**
 * The words a page gives search engines and link previews. Shared so the
 * page the server sends and the page the app then renders say the same
 * thing: a preview card and a tab that disagree look broken.
 *
 * Facts only. The site's own voice is in the homepage and the pitch; these
 * are the lines under a search result.
 */

export const SITE_NAME = "PlayRates";

/** The tab and result title with no page of its own. */
export const SITE_TITLE = `${SITE_NAME} / Video Game Tracker`;

/** The pitch, word for word. Kept in step with BRAND_PITCH in the frontend
 *  by a test there. */
export const SITE_DESCRIPTION =
  "Log, rate and review the games you’ve played, manage your backlog and wishlist, and interact with your friends and the community.";

/** Search engines show about this much before cutting a description off. */
export const DESCRIPTION_MAX = 155;

export const pageTitle = (page?: string | null): string =>
  page ? `${page} / ${SITE_NAME}` : SITE_TITLE;

/** Cut at a word, not mid-way through one, with an ellipsis if anything
 *  went. Whitespace is folded first: these come from prose with line breaks. */
export const truncateDescription = (
  text: string,
  max = DESCRIPTION_MAX,
): string => {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:!?-]+$/, "")}…`;
};

/** "A, B and C". */
const listOf = (items: string[]): string =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

export interface GameMetaInput {
  title: string;
  releaseDate: string | null;
  /** Display names, e.g. "PlayStation", not slugs. */
  platforms: string[];
  avgRating: number | null;
  ratingCount: number;
  /** Display names, e.g. "Adventure". */
  genres?: string[];
  /** The critics' average, 0 to 100. */
  criticScore?: number | null;
}

const yearOf = (date: string | null): string | null =>
  date && /^\d{4}/.test(date) ? date.slice(0, 4) : null;

/** "Hades (2020)": the page's name, before the site's is added. */
export const gamePageName = ({
  title,
  releaseDate,
}: Pick<GameMetaInput, "title" | "releaseDate">): string => {
  const year = yearOf(releaseDate);
  return year ? `${title} (${year})` : title;
};

export const gameDescription = (game: GameMetaInput): string => {
  const year = yearOf(game.releaseDate);
  const platforms = game.platforms.slice(0, 4);
  const genres = (game.genres ?? []).slice(0, 3);
  const opening = `${game.title}${year ? ` (${year})` : ""}${
    platforms.length > 0 ? ` on ${listOf(platforms)}` : ""
  }.`;
  const critics =
    game.criticScore !== null && game.criticScore !== undefined
      ? ` Critic score ${Math.round(game.criticScore)}/100.`
      : "";
  const kind = genres.length > 0 ? ` ${genres.join(", ")}.` : "";
  const rated =
    game.ratingCount > 0 && game.avgRating !== null
      ? ` Rated ${game.avgRating.toFixed(1)}/10 from ${game.ratingCount} ${
          game.ratingCount === 1 ? "rating" : "ratings"
        } on ${SITE_NAME}.`
      : ` Log it on ${SITE_NAME}.`;
  return truncateDescription(opening + critics + kind + rated);
};

export const profileDescription = (username: string, bio: string): string =>
  bio.trim()
    ? truncateDescription(bio)
    : `${username}’s games on ${SITE_NAME}.`;

/* IGDB's own names stop reading once "games" follows them. */
const GENRE_LABELS: Record<string, string> = {
  adventure: "Adventure",
  "card-and-board-game": "Card and board",
  "hack-and-slash-beat-em-up": "Hack and slash",
  indie: "Indie",
  platform: "Platform",
  puzzle: "Puzzle",
  "quiz-trivia": "Quiz",
  racing: "Racing",
  "real-time-strategy-rts": "Real-time strategy",
  "role-playing-rpg": "Role-playing",
  shooter: "Shooter",
  simulator: "Simulation",
  sport: "Sports",
  strategy: "Strategy",
  "turn-based-strategy-tbs": "Turn-based strategy",
  "visual-novel": "Visual novel",
};

/** A genre as it's said before "games": its own name where that reads. */
export function genreLabel(slug: string, name: string): string;
export function genreLabel(slug: string, name?: string): string | undefined;
export function genreLabel(slug: string, name?: string) {
  return Object.hasOwn(GENRE_LABELS, slug) ? GENRE_LABELS[slug] : name;
}

/** What a page with no data of its own says in its head: the same words
 *  the app sets once it loads, so the server's copy and the app's agree. */
export interface FixedPageMeta {
  /** Null is the site's own title. */
  title: string | null;
  description?: string;
  /** Pages that are someone's own (settings, progress) or a step in a
   *  flow: nothing in them for a search result. */
  noindex?: boolean;
}

export const FIXED_PAGES: Record<string, FixedPageMeta> = {
  "/library": {
    title: "Library",
    description:
      "Every game on PlayRates, from this year’s releases to the classics: search them, sort by critics or players, and browse them by genre and platform.",
  },
  "/community": {
    title: "Community",
    description:
      "Threads about games on PlayRates: what to play next, what people thought of the ending, and everything in between.",
  },
  "/people": {
    title: "People",
    description: "Find people on PlayRates who play and rate like you.",
  },
  "/privacy": {
    title: "Privacy",
    description: "What PlayRates keeps about you and why.",
  },
  "/terms": {
    title: "Terms",
    description: "The rules for having an account on PlayRates.",
  },
  "/contact": { title: "Contact", description: "How to get in touch." },
  "/community/new": { title: "New thread", noindex: true },
  "/progress": { title: "Your progress", noindex: true },
  "/shop": { title: "Shop", noindex: true },
  "/settings": { title: "Settings", noindex: true },
  "/reset-password": { title: "Set a new password", noindex: true },
  "/join": { title: "Create your account", noindex: true },
  "/join/confirmed": { title: "Email confirmed", noindex: true },
  "/login": { title: "Log in", noindex: true },
  "/welcome": { title: "Welcome", noindex: true },
  "/unsubscribe": { title: "Unsubscribe", noindex: true },
  // Your own profile, by no name: the app sends you to it.
  "/user": { title: null, noindex: true },
};
