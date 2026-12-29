import {
  FIXED_PAGES,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_ORIGIN,
  GAMING_25_CENTRE,
  GAMING_25_SIZE,
  gameDescription,
  genreLabel,
  gaming25ImageQueryVersion,
  gaming25Label,
  gamePageName,
  pageTitle,
  profileDescription,
  toPlainText,
  truncateDescription,
  type EventDetail,
  type RichTextDoc,
  type ThreadCategory,
  HUB_FIRST_YEAR,
  hubFilters,
  hubPath,
  hubWords,
  isBrowsable,
  isHubYear,
  mostPlayedHeading,
  type Hub,
  gameTrail,
  gaming25Trail,
  hubTrail,
  listTrail,
  TIERS,
  reviewTrail,
  threadTrail,
  topicTrail,
  topicPath,
  isThreadCategory,
  THREAD_CATEGORIES,
  TOPIC_WORDS,
  EVENTS_CRUMB,
  EVENTS_WORDS,
  eventPath,
  eventTrail,
  eventLead,
  eventWords,
  giveawayEnds,
  pounds,
  REVEAL_TAG_LABELS,
  isWrappedYear,
  wrappedPath,
  wrappedTrail,
  wrappedVersion,
  CARD_THEME_KEYS,
  levelFor,
} from "@playrates/shared";
import type { Repositories } from "../../repositories.js";
import type { GameRow, GenreRow } from "../../types/database.types.js";
import type { ReviewRowJoined } from "../reviews/reviews.repository.js";
import { memoFor } from "../../lib/memo.js";
import { inGridOrder } from "../gaming25/gaming25.mapper.js";
import { toWrapped, wrappedSummary } from "../wrapped/wrapped.mapper.js";
import { buildEvents } from "../events/buildEvents.js";
import {
  aboutVisibilityOf,
  toProfileVisibility,
} from "../profiles/profiles.mapper.js";
import { excerpt, toParagraphs, type PageBody } from "./body.js";
import type {
  CardGame,
  GameCard,
  EventCard,
  HubCard,
  ListCard,
  ProfileCard,
  ReviewCard,
} from "../share/cards.js";
import { LIST_COVERS, quoteOf } from "../share/cards.js";
import { cardVersion, shareImageUrl } from "../share/versions.js";
import { isWrappedPublished } from "../wrapped/wrapped.ready.js";
import {
  DEFAULT_IMAGE,
  WIDE_IMAGE_SIZE,
  breadcrumbList,
  type HeadMeta,
} from "./head.js";

/** Below this many, an average is one person's opinion, and a star rating
 *  in search results would say otherwise. */
const MIN_RATINGS_FOR_STARS = 3;

type Repos = Pick<
  Repositories,
  | "games"
  | "platforms"
  | "genres"
  | "profiles"
  | "community"
  | "reviews"
  | "lists"
  | "gaming25"
  | "events"
  | "awards"
  | "showcase"
  | "giveaway"
  | "notifications"
  | "progress"
  | "friends"
  | "blocks"
  | "wrapped"
  | "gameLogs"
  | "admin"
>;

/** What a hub page names in its HTML. */
const HUB_GAMES_IN_BODY = 24;
/** What the home page says to a reader that doesn't run it. */
const HOME_TEXT =
  "Keep a log of every game you’ve played, are playing and want to play. Rate them out of ten, write reviews, make lists, and see what your friends are playing.";

/** How many threads the community page names in its HTML. */
const THREADS_IN_BODY = 20;
/** A year's most played, under its best. */
const MOST_PLAYED_IN_BODY = 10;

/** A hub as its address asks for it, before its names are looked up. */
export type HubRequest =
  | { kind: "year"; year: number }
  | { kind: "genre" | "platform"; slug: string }
  | { kind: "upcoming" }
  | { kind: "similar"; gameId: number };

/** How many reviews or replies a page carries in its HTML. */
const REVIEWS_IN_BODY = 5;
const REPLIES_IN_BODY = 20;

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const formatDay = (iso: string) => day.format(new Date(iso));
const formatMonth = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));

const hours = (value: number | null) =>
  value === null ? null : `${Math.round(value * 10) / 10}h`;

/** A review as a reader without the app sees it: a private author has no
 *  name, as everywhere else, and a spoiler keeps its text to itself. */
const reviewItem = (row: ReviewRowJoined, withGame: boolean) => ({
  title: withGame
    ? row.game_title
    : row.author_profile_visibility === "everyone" && row.author_username
      ? row.author_username
      : "A private account",
  meta: [
    row.rating !== null ? `${Number(Number(row.rating).toFixed(2))}/10` : null,
    formatDay(row.created_at),
  ]
    .filter(Boolean)
    .join(" · "),
  text: row.contains_spoilers ? "Contains spoilers." : excerpt(row.body),
});

/**
 * What the server says about a page before the app loads: enough for a
 * link preview and a search result. Read straight from the repositories,
 * never through a service, so rendering a page can't set off an IGDB call.
 *
 * Each returns null when there is nothing at that address.
 */
const organisations = (names: string[]) =>
  names.map((name) => ({ "@type": "Organization", name }));

/** A game as a card draws it. */
const cardGame = (row: {
  title: string;
  box_art_url: string | null;
  cover_url: string | null;
  banner_url: string | null;
}): CardGame => ({
  title: row.title,
  cover: row.box_art_url ?? row.cover_url,
  // The wide art is made to sit behind words; a screenshot will do.
  art: row.cover_url ?? row.banner_url,
});

const gameCardOf = (row: GameRow): GameCard => ({
  game: cardGame(row),
  year: row.release_date ? row.release_date.slice(0, 4) : null,
  developer: row.developers[0] ?? null,
  average:
    row.avg_rating === null || row.rating_count === 0
      ? null
      : Number(row.avg_rating),
});
const gameCardVersion = (card: GameCard) => cardVersion("game", card);

/** A profile's card changes with what they log, which its row only
 *  partly says; the day keeps "Playing" from lagging long. */
const profileCardVersion = (
  row: {
    username: string;
    avatar_url: string | null;
    xp: number;
    card_theme: string | null;
  },
  now: Date,
) =>
  cardVersion(
    "profile",
    row.username,
    row.avatar_url,
    row.xp,
    row.card_theme,
    now.toISOString().slice(0, 10),
  );

const listCardVersion = (row: {
  updated_at: string;
  name: string;
  game_count: number;
  owner_username: string;
}) =>
  cardVersion(
    "list",
    row.updated_at,
    row.name,
    row.game_count,
    row.owner_username,
  );

/** A review's card, or the game's where its author isn't open to all. */
const reviewCardOf = (row: ReviewRowJoined, game: GameRow) => {
  if (
    (row.author_profile_visibility ?? "everyone") !== "everyone" ||
    !row.author_username
  ) {
    const card = gameCardOf(game);
    return { kind: "game" as const, card, version: gameCardVersion(card) };
  }
  const card: ReviewCard = {
    game: cardGame(game),
    author: row.author_username,
    rating: row.rating === null ? null : Number(row.rating),
    quote: row.contains_spoilers ? null : quoteOf(row.body),
  };
  return {
    kind: "review" as const,
    card,
    version: cardVersion("review", card),
  };
};

/** Fewer covers than this and the wall has holes: the site's own card
 *  says it better. */
const HUB_WALL_MIN = 10;

export const createPagesService = (
  repos: Repos,
  clock: () => Date = () => new Date(),
) => {
  const { events } = buildEvents(repos);
  // Every game page names its platforms and genres, and they hardly change.
  const platformList = memoFor(10 * 60_000, () => repos.platforms.list());
  const genreList = memoFor(10 * 60_000, () => repos.genres.list());

  /** What else a game is called, as searches put it: "FF9" for Final
   *  Fantasy IX. Not its own title again in other capitals. */
  const otherNames = (row: { title: string; alt_names?: string[] | null }) =>
    [
      ...new Map(
        (row.alt_names ?? [])
          .filter((name) => name.toLowerCase() !== row.title.toLowerCase())
          .map((name) => [name.toLowerCase(), name] as const),
      ).values(),
    ].slice(0, 6);

  /** Every hub, as links: this year's best and last year's, what's
   *  coming, each genre and each platform. */
  const hubLinks = async () => {
    const [genres, platforms] = await Promise.all([
      genreList(),
      platformList(),
    ]);
    const thisYear = new Date().getUTCFullYear();
    return [
      ...[thisYear, thisYear - 1].map((year) => ({
        href: hubPath({ kind: "year", year }),
        label: `Best games of ${year}`,
      })),
      { href: "/games/upcoming", label: "Upcoming games" },
      ...genres.map((g) => ({
        href: hubPath({ kind: "genre", slug: g.slug, name: g.name }),
        label: `${genreLabel(g.slug, g.name)} games`,
      })),
      ...platforms
        .filter((p) => isBrowsable(p.slug))
        .map((p) => ({
          href: hubPath({
            kind: "platform",
            slug: p.slug,
            name: p.display_name,
          }),
          label: `${p.display_name} games`,
        })),
    ];
  };

  const gameBody = async (
    row: NonNullable<Awaited<ReturnType<Repos["games"]["findById"]>>>,
    input: { avgRating: number | null; ratingCount: number },
    platformNames: string[],
    genres: GenreRow[],
  ): Promise<PageBody> => {
    const [stats, reviews] = await Promise.all([
      repos.games.playratesStats(row.id),
      repos.reviews.listByGame(row.id, undefined, 0, REVIEWS_IN_BODY - 1),
    ]);
    const genreNames = (row.game_genres ?? []).map(
      ({ genre_slug }) =>
        genres.find((g) => g.slug === genre_slug)?.name ?? genre_slug,
    );
    const year = row.release_date ? Number(row.release_date.slice(0, 4)) : null;
    const played = hours(stats.avgHoursPlayed);
    const toBeat = hours(stats.avgHoursToBeat);
    const facts = [
      row.release_date && {
        label: "Released",
        value: formatDay(row.release_date),
      },
      platformNames.length > 0 && {
        label: "Platforms",
        value: platformNames.join(", "),
      },
      genreNames.length > 0 && {
        label: "Genres",
        value: genreNames.join(", "),
      },
      row.developers?.length > 0 && {
        label: "Developer",
        value: row.developers.join(", "),
      },
      otherNames(row).length > 0 && {
        label: "Also known as",
        value: otherNames(row).join(", "),
      },
      input.avgRating !== null &&
        input.ratingCount > 0 && {
          label: "PlayRates rating",
          value: `${input.avgRating.toFixed(1)}/10 from ${input.ratingCount} ${
            input.ratingCount === 1 ? "rating" : "ratings"
          }`,
        },
      row.log_count > 0 && {
        label: "Logged",
        value: `${row.log_count} ${row.log_count === 1 ? "time" : "times"}`,
      },
      played && { label: "Average time played", value: played },
      toBeat && { label: "Average time to beat", value: toBeat },
      row.critic_score !== null && {
        label: "Critic score",
        value: `${Math.round(row.critic_score)}/100`,
      },
    ].filter((f): f is { label: string; value: string } => !!f);

    return {
      heading: row.title,
      lead: `${row.title} on ${SITE_NAME}, the video game tracker: log it, rate it and review it.`,
      facts,
      text: toParagraphs(row.description ?? ""),
      sections: [
        {
          heading: "Recent reviews",
          items: reviews.rows.map((r) => reviewItem(r, false)),
        },
      ],
      links: [
        ...(row.game_genres ?? []).map(({ genre_slug }, i) => ({
          href: hubPath({ kind: "genre", slug: genre_slug, name: "" }),
          label: `${genreLabel(genre_slug, genreNames[i]!)} games`,
        })),
        ...(row.game_platforms ?? []).map(({ platform_slug }, i) => ({
          href: hubPath({ kind: "platform", slug: platform_slug, name: "" }),
          label: `${platformNames[i]} games`,
        })),
        ...(year !== null && isHubYear(year)
          ? [
              {
                href: hubPath({ kind: "year", year }),
                label: `Best games of ${year}`,
              },
            ]
          : []),
        ...((row.similar_igdb_ids ?? []).length > 0
          ? [
              {
                href: hubPath({ kind: "similar", gameId: row.id, title: "" }),
                label: `Games like ${row.title}`,
              },
            ]
          : []),
        { href: "/library", label: "Browse the library" },
        { href: "/community", label: "Community threads" },
      ],
    };
  };

  const profileBody = async (
    row: NonNullable<Awaited<ReturnType<Repos["profiles"]["findByUsername"]>>>,
  ): Promise<PageBody> => {
    // Past the card, a private profile shows nothing; neither does this.
    if (row.profile_visibility !== "everyone") {
      return {
        heading: row.username,
        lead: "This profile is private.",
      };
    }
    // As a signed-out visitor sees them: no adult games.
    const reviews = await repos.reviews.listByUser(
      row.id,
      undefined,
      0,
      REVIEWS_IN_BODY - 1,
      false,
    );
    return {
      heading: row.username,
      // Only where they let anyone see when they joined.
      lead:
        aboutVisibilityOf(row).joined === "everyone"
          ? `A ${SITE_NAME} member since ${formatMonth(row.created_at)}.`
          : `A ${SITE_NAME} member.`,
      text: toParagraphs(row.bio ?? ""),
      sections: [
        {
          heading: "Recent reviews",
          items: reviews.rows.map((r) => reviewItem(r, true)),
        },
      ],
    };
  };

  const threadBody = (
    thread: NonNullable<Awaited<ReturnType<Repos["community"]["findThread"]>>>,
    messages: Awaited<ReturnType<Repos["community"]["listFirstStanding"]>>,
  ): PageBody => {
    const plain = (body: unknown) =>
      body ? toPlainText(body as RichTextDoc, { hideSpoilers: true }) : "";
    const opening = messages.find((m) => m.is_opening);
    const replies = messages
      .filter((m) => !m.is_opening && !m.deleted_at && m.body)
      .slice(0, REPLIES_IN_BODY);
    return {
      heading: thread.title,
      lead: [
        thread.game_title
          ? `A thread about ${thread.game_title}`
          : thread.topic
            ? `A thread in ${TOPIC_WORDS[thread.topic].name}`
            : "A thread",
        thread.author_username ? `started by ${thread.author_username}` : null,
        `on ${formatDay(thread.created_at)}.`,
      ]
        .filter(Boolean)
        .join(" "),
      text: opening ? toParagraphs(plain(opening.body)) : [],
      sections: [
        {
          heading: "Replies",
          items: replies.map((m) => ({
            title: m.author_username ?? "A deleted account",
            meta: formatDay(m.created_at),
            text: excerpt(plain(m.body)),
          })),
        },
      ],
      links: [
        ...(thread.topic
          ? [
              {
                href: topicPath(thread.topic),
                label: `More threads in ${TOPIC_WORDS[thread.topic].name}`,
              },
            ]
          : []),
        { href: "/community", label: "More community threads" },
      ],
    };
  };

  const topicLinks = () =>
    THREAD_CATEGORIES.map((topic) => ({
      href: topicPath(topic),
      label: TOPIC_WORDS[topic].name,
    }));

  /** A list's games in its own order, adult ones left out as everywhere:
   *  a tier list S down, then the unplaced. */
  const listGames = async (row: { id: number; kind: string }) => {
    const items = (await repos.lists.items(row.id)).sort(
      (a, b) => a.position - b.position,
    );
    const games = new Map(
      (await repos.games.findByIds(items.map((i) => i.game_id)))
        .filter((g) => !g.has_sexual_content)
        .map((g) => [g.id, g]),
    );
    return { items, games };
  };

  /** A hub's games, as its page lists them. Null where there's no hub. */
  const loadHub = async (
    asked: HubRequest,
  ): Promise<{ hub: Hub; rows: GameRow[]; mostPlayed: GameRow[] } | null> => {
    let hub: Hub;
    let rows: GameRow[];
    let mostPlayed: GameRow[] = [];
    if (asked.kind === "similar") {
      const game = await repos.games.findById(asked.gameId);
      if (!game || game.has_sexual_content) return null;
      hub = { kind: "similar", gameId: game.id, title: game.title };
      rows = await repos.games.listByIgdbIds(
        game.similar_igdb_ids ?? [],
        false,
      );
    } else {
      let slice: Exclude<Hub, { kind: "similar" }>;
      if (asked.kind === "year") {
        if (!isHubYear(asked.year)) return null;
        slice = asked;
      } else if (asked.kind === "upcoming") {
        slice = asked;
      } else {
        const known =
          asked.kind === "genre"
            ? (await genreList())
                .filter((g) => g.slug === asked.slug)
                .map((g) => genreLabel(g.slug, g.name))[0]
            : (await platformList()).find(
                (p) => p.slug === asked.slug && isBrowsable(p.slug),
              )?.display_name;
        if (!known) return null;
        slice = { kind: asked.kind, slug: asked.slug, name: known };
      }
      hub = slice;
      const listed = async (
        filters: ReturnType<typeof hubFilters>,
        limit: number,
      ) =>
        (
          await repos.games.list(
            {
              page: 1,
              limit,
              excludeLogged: false,
              count: false,
              ...filters,
              genre: filters.genre ? [filters.genre] : undefined,
            },
            0,
            limit - 1,
            undefined,
            false,
          )
        ).rows;
      const filters = hubFilters(slice);
      [rows, mostPlayed] = await Promise.all([
        listed(filters, HUB_GAMES_IN_BODY),
        slice.kind === "year"
          ? listed({ ...filters, sort: "logged" }, MOST_PLAYED_IN_BODY)
          : Promise.resolve([]),
      ]);
    }
    return { hub, rows, mostPlayed };
  };

  const hubCardOf = (hub: Hub, rows: GameRow[]) => {
    const words = hubWords(
      hub,
      rows.map((g) => g.title),
    );
    const covers = rows
      .map((g) => g.box_art_url ?? g.cover_url)
      .filter((url): url is string => Boolean(url))
      .slice(0, 15);
    if (covers.length < HUB_WALL_MIN) return null;
    const card: HubCard = { heading: words.heading, lead: words.lead, covers };
    return { card, version: cardVersion("hub", card) };
  };

  /** Covers for a wall, adult games left out; none where there are too few
   *  to make one. */
  const wallOf = async (ids: number[]): Promise<string[]> => {
    const wanted = [...new Set(ids)].slice(0, 30);
    if (wanted.length < HUB_WALL_MIN) return [];
    const rows = new Map(
      (await repos.games.findByIds(wanted)).map((g) => [g.id, g]),
    );
    const covers = wanted
      .flatMap((id) => rows.get(id) ?? [])
      .filter((g) => !g.has_sexual_content)
      .flatMap((g) => g.box_art_url ?? g.cover_url ?? [])
      .slice(0, 15);
    return covers.length < HUB_WALL_MIN ? [] : covers;
  };

  const eventGameIds = (event: EventDetail): number[] => [
    ...(event.showcase?.reveals ?? []).flatMap((r) => r.game?.id ?? []),
    ...(event.awards?.categories ?? []).flatMap((c) =>
      c.nominees.flatMap((n) => n.game?.id ?? []),
    ),
  ];

  /** The first of an event's games with wide art, in the page's order. Its
   *  banner before its cover art, which often has the game's own logo on. */
  const eventArt = async (event: EventDetail): Promise<string | null> => {
    const ids = [...new Set(eventGameIds(event))].slice(0, 30);
    if (ids.length === 0) return null;
    const rows = await repos.games.findByIds(ids);
    return (
      ids
        .flatMap((id) => rows.find((g) => g.id === id) ?? [])
        .filter((g) => !g.has_sexual_content)
        .flatMap((g) => g.banner_url ?? g.cover_url ?? [])[0] ?? null
    );
  };

  const eventCardOf = async (event: EventDetail) => {
    const card: EventCard = {
      name: event.name,
      date: formatDay(event.startsAt),
      lead: event.tagline || eventLead(event.about),
      art: await eventArt(event),
    };
    return { card, version: cardVersion("event", card) };
  };

  /** The page of every event wears the latest one's games. */
  const eventsCardOf = async (latest: string | undefined) => {
    const event = latest ? await events.findPublished(latest) : null;
    const card: HubCard = {
      heading: EVENTS_WORDS.title,
      lead: EVENTS_WORDS.description,
      covers: event ? await wallOf(eventGameIds(event)) : [],
    };
    return { card, version: cardVersion("events", card) };
  };

  const topicThreads = (topic: ThreadCategory) =>
    repos.community.listThreads({
      topic,
      sort: "active",
      from: 0,
      to: THREADS_IN_BODY - 1,
      showSexualContent: false,
    });

  /** The covers of the games being talked about, or the logo's pattern for
   *  a topic that isn't about any one game. */
  const topicCardOf = async (
    topic: ThreadCategory,
    rows: { game_id: number | null }[],
  ) => {
    const card: HubCard = {
      heading: "Community",
      lead: TOPIC_WORDS[topic].picture,
      covers: await wallOf(rows.flatMap((t) => t.game_id ?? [])),
    };
    return { card, version: cardVersion("topic", card) };
  };

  return {
    async game(id: number): Promise<HeadMeta | null> {
      const [row, platforms, genres] = await Promise.all([
        repos.games.findById(id),
        platformList(),
        genreList(),
      ]);
      if (!row) return null;

      const names = (row.game_platforms ?? []).map(
        ({ platform_slug }) =>
          platforms.find((p) => p.slug === platform_slug)?.display_name ??
          platform_slug,
      );
      const avgRating = row.avg_rating === null ? null : Number(row.avg_rating);
      const input = {
        title: row.title,
        releaseDate: row.release_date,
        platforms: names,
        avgRating,
        ratingCount: row.rating_count,
        genres: (row.game_genres ?? []).map(
          ({ genre_slug }) =>
            genres.find((g) => g.slug === genre_slug)?.name ?? genre_slug,
        ),
        criticScore: row.critic_score,
      };
      const path = `/game/${row.id}`;
      // Landscape art fills a wide preview; box art is a fallback.
      const image = row.cover_url ?? row.box_art_url;

      // An adult game stays out of search, so it says nothing more here.
      const body = row.has_sexual_content
        ? undefined
        : await gameBody(row, input, names, genres);

      return {
        title: pageTitle(gamePageName(input)),
        description: gameDescription(input),
        path,
        // Adult games show nothing in a preview and stay out of search.
        ...(row.has_sexual_content
          ? { image: DEFAULT_IMAGE, card: "summary" as const }
          : {
              image: shareImageUrl.game(
                row.id,
                gameCardVersion(gameCardOf(row)),
              ),
              imageSize: WIDE_IMAGE_SIZE,
              card: "summary_large_image" as const,
            }),
        noindex: row.has_sexual_content,
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "VideoGame",
              name: row.title,
              ...(otherNames(row).length > 0
                ? { alternateName: otherNames(row) }
                : {}),
              url: `${SITE_ORIGIN}${path}`,
              ...(image ? { image } : {}),
              ...(row.description
                ? { description: truncateDescription(row.description, 500) }
                : {}),
              ...(row.release_date ? { datePublished: row.release_date } : {}),
              ...(names.length > 0 ? { gamePlatform: names } : {}),
              ...((row.game_genres ?? []).length > 0
                ? {
                    genre: (row.game_genres ?? []).map(
                      ({ genre_slug }) =>
                        genres.find((g) => g.slug === genre_slug)?.name ??
                        genre_slug,
                    ),
                  }
                : {}),
              ...(row.developers.length > 0
                ? { author: organisations(row.developers) }
                : {}),
              ...(row.publishers.length > 0
                ? { publisher: organisations(row.publishers) }
                : {}),
              ...(avgRating !== null &&
              row.rating_count >= MIN_RATINGS_FOR_STARS
                ? {
                    aggregateRating: {
                      "@type": "AggregateRating",
                      ratingValue: avgRating.toFixed(1),
                      bestRating: 10,
                      worstRating: 0.5,
                      ratingCount: row.rating_count,
                    },
                  }
                : {}),
            },
            breadcrumbList(gameTrail(row)),
          ],
        },
        body,
      };
    },

    async profile(username: string): Promise<HeadMeta | null> {
      const row = await repos.profiles.findByUsername(username);
      if (!row) return null;
      return {
        title: pageTitle(row.username),
        description: profileDescription(row.username, row.bio),
        path: `/user/${row.username}`,
        // Their card only where anyone may see them; elsewhere, as before.
        ...(toProfileVisibility(row.profile_visibility) === "everyone"
          ? {
              image: shareImageUrl.profile(
                row.username,
                profileCardVersion(row, clock()),
              ),
              imageSize: WIDE_IMAGE_SIZE,
              card: "summary_large_image" as const,
            }
          : {
              image: row.avatar_url ?? DEFAULT_IMAGE,
              card: "summary" as const,
            }),
        type: "profile",
        // Hidden from search, or a profile only some may see past: either
        // way not one to list.
        noindex:
          row.hide_from_search ||
          toProfileVisibility(row.profile_visibility) !== "everyone",
        // Hidden from search means hidden from this too.
        body: row.hide_from_search ? undefined : await profileBody(row),
        // Only for a profile that's listed: the rest say nothing more.
        jsonLd:
          row.hide_from_search ||
          toProfileVisibility(row.profile_visibility) !== "everyone"
            ? undefined
            : {
                "@context": "https://schema.org",
                "@type": "ProfilePage",
                ...(aboutVisibilityOf(row).joined === "everyone"
                  ? { dateCreated: row.created_at }
                  : {}),
                mainEntity: {
                  "@type": "Person",
                  name: row.username,
                  alternateName: row.username,
                  url: `${SITE_ORIGIN}/user/${row.username}`,
                  ...(row.avatar_url ? { image: row.avatar_url } : {}),
                  ...(row.bio
                    ? { description: truncateDescription(row.bio) }
                    : {}),
                },
              },
      };
    },

    /** A list says what it is only where anyone may see it; one kept to
     *  friends or its owner previews as nothing in particular. */
    async list(username: string, id: number): Promise<HeadMeta | null> {
      const row = await repos.lists.card(id);
      if (!row || row.owner_username !== username) return null;
      const open =
        row.visibility === "everyone" && row.owner_visibility === "everyone";
      if (!open) {
        return {
          title: pageTitle("A list"),
          description: SITE_DESCRIPTION,
          path: `/user/${row.owner_username}/lists/${row.id}`,
          image: DEFAULT_IMAGE,
          card: "summary",
          noindex: true,
        };
      }
      const { items, games } = await listGames(row);
      const listed = items.flatMap((i) => games.get(i.game_id) ?? []);
      const tiered = row.kind === "tier";
      // A tier list reads as its tiers, S down, then the games not in one.
      const tierSections = [...TIERS, null].flatMap((tier) => {
        const inTier = items.flatMap((i) =>
          (i.tier ?? null) === tier ? (games.get(i.game_id) ?? []) : [],
        );
        return inTier.length > 0
          ? [
              {
                heading: tier ? `${tier.toUpperCase()} tier` : "Unplaced",
                items: inTier.map((g) => ({
                  title: g.title,
                  meta: g.release_date ? g.release_date.slice(0, 4) : undefined,
                })),
              },
            ]
          : [];
      });
      const body: PageBody = {
        heading: row.name,
        lead: `${tiered ? "A tier list" : row.ranked ? "A ranked list" : "A list"} by ${row.owner_username}, ${row.game_count} ${row.game_count === 1 ? "game" : "games"}.`,
        text: toParagraphs(row.description ?? ""),
        sections: tiered
          ? tierSections
          : [
              {
                heading: "The games",
                items: listed.map((g, i) => ({
                  title: row.ranked ? `${i + 1}. ${g.title}` : g.title,
                  meta: g.release_date ? g.release_date.slice(0, 4) : undefined,
                })),
              },
            ],
        links: [
          {
            href: `/user/${row.owner_username}`,
            label: `${row.owner_username}’s profile`,
          },
        ],
      };

      return {
        body,
        breadcrumbs: listTrail(row.owner_username, row),
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: row.name,
          ...(row.description ? { description: row.description } : {}),
          itemListOrder:
            row.ranked || tiered
              ? "https://schema.org/ItemListOrderAscending"
              : "https://schema.org/ItemListUnordered",
          numberOfItems: listed.length,
          itemListElement: listed.map((g, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: g.title,
            url: `${SITE_ORIGIN}/game/${g.id}`,
          })),
        },
        title: pageTitle(`${row.name}, a list by ${row.owner_username}`),
        description: row.description
          ? truncateDescription(row.description)
          : `${row.game_count} ${row.game_count === 1 ? "game" : "games"} chosen by ${row.owner_username} on PlayRates.`,
        path: `/user/${row.owner_username}/lists/${row.id}`,
        image: shareImageUrl.list(row.id, listCardVersion(row)),
        imageSize: WIDE_IMAGE_SIZE,
        card: "summary_large_image",
        type: "article",
      };
    },

    /** Previews as its own picture where anyone may see it; behind a
     *  private or friends-only profile, as nothing in particular. */
    async gaming25(username: string): Promise<HeadMeta | null> {
      const profile = await repos.profiles.findByUsername(username);
      if (!profile) return null;
      const path = `/user/${profile.username}/gaming-25`;
      const card =
        toProfileVisibility(profile.profile_visibility) === "everyone"
          ? await repos.gaming25.card(profile.id)
          : null;
      if (!card) {
        return {
          title: pageTitle("A Gaming 25"),
          description: SITE_DESCRIPTION,
          path,
          image: DEFAULT_IMAGE,
          card: "summary",
          noindex: true,
        };
      }

      // The centre first, then the rest in grid order, adult games left out.
      const picks = inGridOrder(await repos.gaming25.picks(profile.id));
      const games = new Map(
        (await repos.games.findByIds([...new Set(picks.map((p) => p.gameId))]))
          .filter((row) => !row.has_sexual_content)
          .map((row) => [row.id, row.title]),
      );
      const named = picks
        .filter((p) => games.has(p.gameId))
        .sort(
          (a, b) =>
            Number(b.category === GAMING_25_CENTRE) -
            Number(a.category === GAMING_25_CENTRE),
        );
      const shown = named
        .slice(0, 3)
        .map((p) => `${gaming25Label(p.category)}: ${games.get(p.gameId)}`);
      const more = named.length - shown.length;
      const description =
        shown.length === 0
          ? `${profile.username}’s 25 games, one for each category, on PlayRates.`
          : `${shown.join(" · ")}${more > 0 ? `, and ${more} more` : ""}. ${named.length} of ${GAMING_25_SIZE} picked on PlayRates.`;

      const body: PageBody = {
        heading: `${profile.username}’s Gaming 25`,
        lead: `${named.length} of ${GAMING_25_SIZE} picked, one game for each category.`,
        sections: [
          {
            heading: "The picks",
            items: named.map((p) => ({
              title: games.get(p.gameId)!,
              meta: gaming25Label(p.category),
            })),
          },
        ],
        links: [
          {
            href: `/user/${profile.username}`,
            label: `${profile.username}’s profile`,
          },
        ],
      };

      return {
        body,
        breadcrumbs: gaming25Trail(profile.username),
        title: pageTitle(`${profile.username}’s Gaming 25`),
        description: truncateDescription(description),
        path,
        image: `${SITE_ORIGIN}/api/v1/gaming-25/${encodeURIComponent(profile.username)}/image.jpg?layout=wide&v=${gaming25ImageQueryVersion(card.updated_at, profile.card_theme ?? "default")}`,
        imageSize: WIDE_IMAGE_SIZE,
        card: "summary_large_image",
        type: "article",
      };
    },

    /** Someone's year, never indexed. Its figures and picture are shown
     *  once it's shared, from a profile open to everyone; any other previews as nothing in
     *  particular, so a link doesn't say what the profile keeps to itself. */
    async wrapped(username: string, year: number): Promise<HeadMeta | null> {
      if (!isWrappedYear(year, new Date())) return null;
      // Unpublished, it's a 404 to a crawler too: the head can't know an
      // admin is looking, and the page itself still loads for one.
      if (!(await isWrappedPublished(repos.admin, year))) return null;
      const profile = await repos.profiles.findByUsername(username);
      if (!profile) return null;
      const path = wrappedPath(profile.username, year);
      const shared = {
        title: pageTitle(`${profile.username}’s PlayRates Wrapped ${year}`),
        path,
        breadcrumbs: wrappedTrail(profile.username, year),
        noindex: true,
      };
      const wrapped =
        toProfileVisibility(profile.profile_visibility) === "everyone" &&
        (await repos.wrapped.isShared(profile.id, year))
          ? toWrapped(
              profile.username,
              year,
              await repos.wrapped.forYear(profile.id, year, false),
            )
          : null;
      if (!wrapped?.eligible) {
        return {
          ...shared,
          description: `${profile.username}’s PlayRates Wrapped ${year}.`,
          image: DEFAULT_IMAGE,
          card: "summary",
        };
      }
      return {
        ...shared,
        description: wrappedSummary(wrapped),
        image: `${SITE_ORIGIN}/api/v1/wrapped/${encodeURIComponent(profile.username)}/${year}/image.jpg?layout=wide&v=${wrappedVersion(wrapped)}`,
        imageSize: WIDE_IMAGE_SIZE,
        card: "summary_large_image",
      };
    },

    async thread(id: number): Promise<HeadMeta | null> {
      const thread = await repos.community.findThread(id);
      // An adult game's thread is missing to anyone who hasn't chosen to see
      // it, and a page here is everyone's: its title and opening stay out
      // of the preview. Someone who has chosen still gets it from the app.
      if (!thread || thread.game_has_sexual_content) return null;
      const [messages, game] = await Promise.all([
        // The opening message, then only the replies the page prints.
        repos.community.listFirstStanding(id, REPLIES_IN_BODY + 1),
        thread.game_id ? repos.games.findById(thread.game_id) : null,
      ]);
      // The game's own art, as its page shows.
      const art = game?.cover_url ?? game?.box_art_url ?? null;
      const opening = messages.find((m) => m.is_opening);
      const text = opening?.body
        ? toPlainText(opening.body as RichTextDoc, { hideSpoilers: true })
        : "";
      return {
        title: pageTitle(thread.title),
        description: text ? truncateDescription(text) : SITE_DESCRIPTION,
        path: `/community/thread/${thread.id}`,
        image: art ?? DEFAULT_IMAGE,
        card: "summary_large_image",
        type: "article",
        breadcrumbs: threadTrail(thread),
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "DiscussionForumPosting",
          headline: thread.title,
          url: `${SITE_ORIGIN}/community/thread/${thread.id}`,
          datePublished: thread.created_at,
          ...(text ? { text: truncateDescription(text, 500) } : {}),
          ...(thread.author_username
            ? {
                author: {
                  "@type": "Person",
                  name: thread.author_username,
                  url: `${SITE_ORIGIN}/user/${thread.author_username}`,
                },
              }
            : {}),
          commentCount: Number(thread.message_count) - (opening ? 1 : 0),
          ...(thread.game_title && thread.game_id
            ? {
                about: {
                  "@type": "VideoGame",
                  name: thread.game_title,
                  url: `${SITE_ORIGIN}/game/${thread.game_id}`,
                },
              }
            : {}),
        },
        body: threadBody(thread, messages),
      };
    },

    /** One category's threads, the busiest first. Only the ones there are. */
    async topic(slug: string): Promise<HeadMeta | null> {
      if (!isThreadCategory(slug)) return null;
      const words = TOPIC_WORDS[slug];
      const path = topicPath(slug);
      const { rows } = await topicThreads(slug);
      const { version } = await topicCardOf(slug, rows);
      return {
        title: pageTitle(words.name),
        description: words.description,
        path,
        image: shareImageUrl.topic(slug, version),
        imageSize: WIDE_IMAGE_SIZE,
        card: "summary_large_image",
        type: "website",
        breadcrumbs: topicTrail(slug),
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: words.name,
          description: words.description,
          url: `${SITE_ORIGIN}${path}`,
        },
        body: {
          heading: words.name,
          lead: words.description,
          sections: [
            {
              heading: "Busy threads",
              items: rows.map((t) => ({
                title: t.title,
                href: `/community/thread/${t.id}`,
              })),
            },
          ],
          links: [
            ...topicLinks().filter((link) => link.href !== path),
            { href: "/community", label: "Community threads" },
          ],
        },
      };
    },

    /** A review on its own page. A private one, or one of an adult game,
     *  isn't a page at all; one by someone whose profile isn't open to all
     *  asks not to be listed and names no one. */
    async review(id: number): Promise<HeadMeta | null> {
      const row = await repos.reviews.findById(id);
      if (!row || !row.is_public || row.game_has_sexual_content) return null;
      const reviewed = await repos.games.findById(row.game_id);
      const drawn = reviewed ? reviewCardOf(row, reviewed) : null;
      const hidden =
        (row.author_profile_visibility ?? "everyone") !== "everyone";
      const author = hidden ? null : row.author_username;
      const game = row.game_title;
      const heading = author
        ? `${author}’s review of ${game}`
        : `A review of ${game}`;
      // A spoiler is kept off the page and out of the preview, as the app
      // keeps it behind a tap.
      const text = row.contains_spoilers ? "" : row.body.trim();
      const rating = row.rating === null ? null : Number(row.rating);
      return {
        title: pageTitle(heading),
        description: text
          ? truncateDescription(text)
          : `${heading}. It contains spoilers.`,
        path: `/review/${row.id}`,
        image: drawn
          ? drawn.kind === "review"
            ? shareImageUrl.review(row.id, drawn.version)
            : shareImageUrl.game(row.game_id, drawn.version)
          : (row.game_cover_url ?? DEFAULT_IMAGE),
        ...(drawn ? { imageSize: WIDE_IMAGE_SIZE } : {}),
        card: "summary_large_image",
        type: "article",
        noindex: hidden,
        breadcrumbs: reviewTrail({
          id: row.id,
          game: { id: row.game_id, title: game },
          author,
        }),
        jsonLd: hidden
          ? undefined
          : {
              "@context": "https://schema.org",
              "@type": "Review",
              url: `${SITE_ORIGIN}/review/${row.id}`,
              datePublished: row.created_at,
              itemReviewed: {
                "@type": "VideoGame",
                name: game,
                url: `${SITE_ORIGIN}/game/${row.game_id}`,
              },
              ...(author
                ? {
                    author: {
                      "@type": "Person",
                      name: author,
                      url: `${SITE_ORIGIN}/user/${author}`,
                    },
                  }
                : {}),
              ...(text ? { reviewBody: truncateDescription(text, 2000) } : {}),
              ...(rating !== null
                ? {
                    reviewRating: {
                      "@type": "Rating",
                      ratingValue: rating,
                      bestRating: 10,
                      worstRating: 0,
                    },
                  }
                : {}),
            },
        body: hidden
          ? undefined
          : {
              heading,
              lead: [
                rating !== null ? `Rated ${rating}/10,` : null,
                `written ${formatDay(row.created_at)}.`,
              ]
                .filter(Boolean)
                .join(" "),
              text: text ? toParagraphs(text) : ["It contains spoilers."],
              links: [
                { href: `/game/${row.game_id}`, label: `More about ${game}` },
              ],
            },
      };
    },

    /** A page of games chosen one way. Null for a genre, platform, year
     *  or game the site doesn't have. */
    async hub(asked: HubRequest): Promise<HeadMeta | null> {
      const loaded = await loadHub(asked);
      if (!loaded) return null;
      const { hub, rows, mostPlayed } = loaded;

      const words = hubWords(
        hub,
        hub.kind === "similar" ? [] : rows.map((g) => g.title),
      );
      const path = hubPath(hub);
      const gameItem = (g: GameRow) => ({
        title: g.title,
        href: `/game/${g.id}`,
        meta:
          [
            g.release_date ? formatDay(g.release_date) : null,
            g.critic_score !== null
              ? `Critic score ${Math.round(g.critic_score)}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
      });
      const years =
        hub.kind === "year"
          ? [hub.year - 1, hub.year + 1].filter((y) => isHubYear(y))
          : [];
      return {
        title: pageTitle(words.title),
        description: words.description,
        path,
        ...(() => {
          const drawn = hubCardOf(hub, rows);
          return drawn
            ? {
                image: shareImageUrl.hub(
                  hubPath(hub).replace(/^\/(games\/)?/, ""),
                  drawn.version,
                ),
                imageSize: WIDE_IMAGE_SIZE,
                card: "summary_large_image" as const,
              }
            : { image: DEFAULT_IMAGE, card: "summary_large_image" as const };
        })(),
        // A game with nothing like it is a page with nothing on it.
        noindex: rows.length === 0,
        breadcrumbs: hubTrail(hub),
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: words.heading,
          itemListElement: rows.map((g, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: g.title,
            url: `${SITE_ORIGIN}/game/${g.id}`,
          })),
        },
        body: {
          heading: words.heading,
          lead: words.lead,
          text: words.intro ? [words.intro] : undefined,
          sections: [
            { heading: "The games", items: rows.map(gameItem) },
            ...(hub.kind === "year"
              ? [
                  {
                    heading: mostPlayedHeading(hub.year),
                    items: mostPlayed.map(gameItem),
                  },
                ]
              : []),
          ],
          links: [
            ...years.map((y) => ({
              href: hubPath({ kind: "year", year: y }),
              label: `Best games of ${y}`,
            })),
            ...(hub.kind === "upcoming"
              ? []
              : [{ href: "/games/upcoming", label: "Upcoming games" }]),
            { href: "/library", label: "Browse the library" },
          ],
        },
      };
    },

    /** What a game's card shows; null for no such game or an adult one. */
    async gameCard(
      id: number,
    ): Promise<{ card: GameCard; version: string } | null> {
      const row = await repos.games.findById(id);
      if (!row || row.has_sexual_content) return null;
      const card = gameCardOf(row);
      return { card, version: gameCardVersion(card) };
    },

    /** A public review's card, by someone whose profile is open to all. */
    async reviewCard(
      id: number,
    ): Promise<{ card: ReviewCard; version: string } | null> {
      const row = await repos.reviews.findById(id);
      if (!row || !row.is_public || row.game_has_sexual_content) return null;
      const game = await repos.games.findById(row.game_id);
      const drawn = game ? reviewCardOf(row, game) : null;
      return drawn?.kind === "review"
        ? { card: drawn.card, version: drawn.version }
        : null;
    },

    /** Someone's card, drawn only for a profile anyone may see. */
    async profileCard(
      username: string,
    ): Promise<{ card: ProfileCard; version: string } | null> {
      const row = await repos.profiles.findByUsername(username);
      if (!row || toProfileVisibility(row.profile_visibility) !== "everyone") {
        return null;
      }
      const latest = (status?: string) =>
        repos.gameLogs.listByUser(
          row.id,
          { status, sort: status ? "played" : "added", direction: "desc" },
          0,
          4,
        );
      const [metrics, playing, recent] = await Promise.all([
        repos.progress.metrics(row.id),
        latest("playing"),
        latest(),
      ]);
      const shown = (rows: typeof playing.rows) =>
        rows.find((log) => log.game && !log.game.has_sexual_content)?.game ??
        null;
      const now = shown(playing.rows);
      const behind = now ?? shown(recent.rows);
      const theme = (row.card_theme ?? "default") as ProfileCard["theme"];
      const card: ProfileCard = {
        username: row.username,
        avatarUrl: row.avatar_url,
        level: levelFor(row.xp ?? 0).level,
        playing: now?.title ?? null,
        art: behind ? cardGame(behind).art : null,
        stats: {
          logged: metrics.logged ?? 0,
          finished: metrics.finished ?? 0,
          reviews: metrics.reviews ?? 0,
          hours: metrics.hours ?? 0,
        },
        theme: CARD_THEME_KEYS.includes(theme) ? theme : "default",
      };
      return { card, version: profileCardVersion(row, clock()) };
    },

    /** A list's card, where anyone may see the list. */
    async listCard(
      id: number,
    ): Promise<{ card: ListCard; version: string } | null> {
      const row = await repos.lists.card(id);
      if (
        !row ||
        row.visibility !== "everyone" ||
        row.owner_visibility !== "everyone"
      ) {
        return null;
      }
      const { items, games } = await listGames(row);
      const order =
        row.kind === "tier"
          ? [...TIERS, null].flatMap((tier) =>
              items.filter((i) => (i.tier ?? null) === tier),
            )
          : row.ranked
            ? items
            : // An unranked list leads with the covers its owner picked.
              [
                ...(row.cover_game_ids ?? []).flatMap(
                  (id) => items.find((i) => i.game_id === id) ?? [],
                ),
                ...items.filter(
                  (i) => !(row.cover_game_ids ?? []).includes(i.game_id),
                ),
              ];
      const card: ListCard = {
        name: row.name,
        owner: row.owner_username,
        count: row.game_count,
        games: order
          .flatMap((i) => games.get(i.game_id) ?? [])
          .slice(0, LIST_COVERS)
          .map(cardGame),
      };
      return { card, version: listCardVersion(row) };
    },

    /** A hub's wall of covers, where it has enough of them. */
    async hubCard(
      asked: HubRequest,
    ): Promise<{ card: HubCard; version: string } | null> {
      const loaded = await loadHub(asked);
      return loaded ? hubCardOf(loaded.hub, loaded.rows) : null;
    },

    async eventsCard() {
      return eventsCardOf((await repos.events.list(true))[0]?.slug);
    },

    async eventCard(slug: string) {
      const event = await events.findPublished(slug);
      return event ? eventCardOf(event) : null;
    },

    async topicCard(slug: string) {
      if (!isThreadCategory(slug)) return null;
      return topicCardOf(slug, (await topicThreads(slug)).rows);
    },

    /** Every published event, the latest to start first. */
    async events(): Promise<HeadMeta> {
      const rows = await repos.events.list(true);
      const { version } = await eventsCardOf(rows[0]?.slug);
      return {
        title: pageTitle(EVENTS_WORDS.title),
        description: EVENTS_WORDS.description,
        path: EVENTS_CRUMB.path,
        image: shareImageUrl.events(version),
        imageSize: WIDE_IMAGE_SIZE,
        card: "summary_large_image",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: EVENTS_WORDS.title,
          itemListElement: rows.map((e, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: e.name,
            url: `${SITE_ORIGIN}${eventPath(e.slug)}`,
          })),
        },
        body: {
          heading: EVENTS_WORDS.title,
          lead: EVENTS_WORDS.description,
          sections: [
            {
              heading: "Events",
              items: rows.map((e) => ({
                title: e.name,
                meta: formatDay(e.starts_at),
                text: eventLead(e.about) || undefined,
              })),
            },
          ],
        },
      };
    },

    /** An event, and whatever its kind adds: an awards night's nominees.
     *  Null for a draft or no such event. */
    async event(slug: string): Promise<HeadMeta | null> {
      const event = await events.findPublished(slug);
      if (!event) return null;
      const words = eventWords(event);
      const { version } = await eventCardOf(event);
      return {
        title: pageTitle(words.title),
        description: truncateDescription(words.description),
        path: eventPath(event.slug),
        image: shareImageUrl.event(event.slug, version),
        imageSize: WIDE_IMAGE_SIZE,
        card: "summary_large_image",
        breadcrumbs: eventTrail(event),
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Event",
          name: event.name,
          description: words.description,
          startDate: event.startsAt,
          ...(event.endsAt ? { endDate: event.endsAt } : {}),
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
          location: {
            "@type": "VirtualLocation",
            url:
              event.watchUrl ??
              event.organiserUrl ??
              `${SITE_ORIGIN}${eventPath(event.slug)}`,
          },
          ...(event.organiser
            ? {
                organizer: {
                  "@type": "Organization",
                  name: event.organiser,
                  ...(event.organiserUrl ? { url: event.organiserUrl } : {}),
                },
              }
            : {}),
        },
        body: {
          heading: event.name,
          lead: words.description,
          facts: [
            { label: "When", value: formatDay(event.startsAt) },
            ...(event.giveaway && event.endsAt
              ? [
                  { label: "Ends", value: giveawayEnds(event.endsAt) },
                  {
                    label: "Picked at random",
                    value: `${pounds(event.giveaway.drawPrize)} Steam gift card`,
                  },
                  {
                    label: "Most friends invited",
                    value: `${pounds(event.giveaway.invitePrize)} Steam gift card`,
                  },
                ]
              : []),
          ],
          text: event.about ? toParagraphs(event.about) : undefined,
          sections: [
            ...(event.showcase && event.showcase.reveals.length > 0
              ? [
                  {
                    heading: "Every reveal",
                    items: event.showcase.reveals.map((r) => ({
                      title: r.game?.title ?? r.label ?? "",
                      meta: REVEAL_TAG_LABELS[r.tag],
                    })),
                  },
                ]
              : []),
            ...(event.awards?.categories ?? []).map((category) => ({
              heading: category.name,
              items: category.nominees.map((n) => ({
                title: n.label ?? n.game?.title ?? "",
                meta:
                  [
                    n.label ? n.game?.title : null,
                    n.detail,
                    n.won ? "Winner" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined,
              })),
            })),
          ],
          links: [{ href: EVENTS_CRUMB.path, label: "Every event" }],
        },
      };
    },

    async eventPaths(): Promise<{ path: string; lastmod: string }[]> {
      return (await repos.events.list(true)).map((e) => ({
        path: eventPath(e.slug),
        lastmod: e.updated_at,
      }));
    },

    /** The home page as words, and the way from it into the catalogue. */
    async homeBody(): Promise<PageBody> {
      return {
        heading: `${SITE_NAME}, the video game tracker`,
        lead: SITE_DESCRIPTION,
        text: [HOME_TEXT],
        links: [
          ...(await hubLinks()),
          { href: "/library", label: "Browse the library" },
          { href: "/community", label: "Community threads" },
        ],
      };
    },

    /** What a fixed page with something to list says without the app:
     *  the library its way in, the community its busiest threads. */
    async fixedBody(path: string): Promise<PageBody | undefined> {
      const page = FIXED_PAGES[path];
      if (path === "/library") {
        return {
          heading: "Library",
          lead: page?.description,
          links: await hubLinks(),
        };
      }
      if (path === "/community") {
        const { rows } = await repos.community.listThreads({
          sort: "active",
          from: 0,
          to: THREADS_IN_BODY - 1,
          showSexualContent: false,
        });
        return {
          heading: "Community",
          lead: page?.description,
          sections: [
            {
              heading: "Busy threads",
              items: rows.map((t) => ({
                title: t.title,
                href: `/community/thread/${t.id}`,
                meta:
                  t.game_title ??
                  (t.topic ? TOPIC_WORDS[t.topic].name : undefined),
              })),
            },
          ],
          links: topicLinks(),
        };
      }
      return undefined;
    },

    /** Every hub worth a search engine's visit: each year's best, each
     *  genre and platform, and what's coming. The two that change by the
     *  day say so; the rest change too slowly to date. */
    async hubPaths(): Promise<{ path: string; lastmod?: string }[]> {
      const [genres, platforms] = await Promise.all([
        genreList(),
        platformList(),
      ]);
      const thisYear = new Date().getUTCFullYear();
      const years = Array.from(
        { length: thisYear - HUB_FIRST_YEAR + 1 },
        (_, i) => thisYear - i,
      );
      return [
        { kind: "upcoming" } as const,
        ...years.map((year) => ({ kind: "year", year }) as const),
        ...genres.map(
          (g) => ({ kind: "genre", slug: g.slug, name: g.name }) as const,
        ),
        ...platforms
          .filter((p) => isBrowsable(p.slug))
          .map(
            (p) =>
              ({
                kind: "platform",
                slug: p.slug,
                name: p.display_name,
              }) as const,
          ),
      ].map((hub) =>
        hub.kind === "upcoming" ||
        (hub.kind === "year" && hub.year === thisYear)
          ? {
              path: hubPath(hub),
              lastmod: new Date().toISOString().slice(0, 10),
            }
          : { path: hubPath(hub) },
      );
    },
  };
};

export type PagesService = ReturnType<typeof createPagesService>;
