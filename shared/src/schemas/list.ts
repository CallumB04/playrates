import type { ReactionCount, ReactionKey } from "./reactions.js";
import type { Game } from "./game.js";
import type { ProfileVisibility } from "./profile.js";
import type { ProfileAccent } from "./profileAccent.js";

export const MAX_LIST_GAMES = 500;
export const MAX_LISTS = 100;
export const MAX_LIST_COVERS = 4;
export const LIST_NAME_MAX = 80;
export const LIST_DESCRIPTION_MAX = 500;

/** What a list is: games in any order, in places, or in tiers. */
export const LIST_KINDS = ["list", "ranked", "tier"] as const;
export type ListKind = (typeof LIST_KINDS)[number];

/** A tier list's tiers, best first. A game in none is unplaced. */
export const TIERS = ["s", "a", "b", "c", "d", "f"] as const;
export type Tier = (typeof TIERS)[number];

/** New is by when a list was made, not changed, so ticking a game into
 *  one doesn't send it to the top. */
export const LIST_SORTS = ["new", "popular"] as const;
export type ListSort = (typeof LIST_SORTS)[number];

export interface ListCover {
  id: number;
  title: string;
  coverUrl: string | null;
}

export interface ListOwner {
  username: string;
  avatarUrl: string | null;
  accent: ProfileAccent;
}

/** A list as its card shows it. */
export interface GameListSummary {
  id: number;
  name: string;
  description: string;
  visibility: ProfileVisibility;
  colour: ProfileAccent | null;
  ranked: boolean;
  kind: ListKind;
  gameCount: number;
  voteCount: number;
  votedByViewer: boolean;
  myReaction: ReactionKey | null;
  reactions: ReactionCount[];
  /** Up to four, in place: the ones picked, then the list's first games. */
  covers: ListCover[];
  owner: ListOwner;
  createdAt: string;
  updatedAt: string;
}

export interface GameListEntry {
  game: Game;
  /** Its place, from 1. */
  rank: number;
  /** On a tier list, its tier; null while unplaced, and on other lists. */
  tier: Tier | null;
  addedAt: string;
}

/** A list with all of its games: at most MAX_LIST_GAMES, so no paging. */
export interface GameListDetail extends GameListSummary {
  /** What its owner picked, or null for the first four. */
  coverGameIds: number[] | null;
  games: GameListEntry[];
}

/** One of your own lists, for Add to list. */
export interface MyListOption {
  id: number;
  name: string;
  colour: ProfileAccent | null;
  visibility: ProfileVisibility;
  gameCount: number;
  /** The game asked about is in it. */
  hasGame: boolean;
  /** Up to four, as a list's card shows them. Absent from an older API. */
  covers?: ListCover[];
}

/* Raised whenever the picture's design or wording changes: a versioned URL
   is cached, so a list nobody has touched would keep its old picture. */
const LIST_IMAGE_REVISION = 6;

/** The `v` a list's shared picture carries. */
export const listImageVersion = (updatedAt: string): string =>
  `${LIST_IMAGE_REVISION}.${Date.parse(updatedAt)}`;
