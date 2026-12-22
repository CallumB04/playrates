import type { ReactionState } from "@playrates/shared";
import {
  MAX_LIST_COVERS,
  LIST_KINDS,
  TIERS,
  type GameListSummary,
  type ListCover,
  type ListKind,
  type Tier,
  type ProfileAccent,
} from "@playrates/shared";
import { toProfileVisibility } from "../profiles/profiles.mapper.js";
import type { ListCardRow } from "./lists.repository.js";

/**
 * The games a list's picture shows: the ones its owner picked, then its
 * first games to fill the places left, four at most. A pick that has left
 * the list since is passed over.
 */
export const listCovers = (
  picked: number[] | null,
  inList: number[],
): number[] => {
  const present = new Set(inList);
  const chosen = (picked ?? []).filter((id) => present.has(id));
  const rest = inList.filter((id) => !chosen.includes(id));
  return [...chosen, ...rest].slice(0, MAX_LIST_COVERS);
};

/** The cover ids a card needs, before their games are looked up. The
 *  service drops a pick as its game leaves the list, so the picks stand;
 *  its first four games are all it needs to fill with. */
export const cardCoverIds = (row: ListCardRow): number[] =>
  listCovers(row.cover_game_ids, [
    ...(row.cover_game_ids ?? []),
    ...row.first_game_ids,
  ]);

/** An unknown kind (from a newer migration) reads as a plain list. */
export const toListKind = (kind: string): ListKind =>
  (LIST_KINDS as readonly string[]).includes(kind)
    ? (kind as ListKind)
    : "list";

export const toTier = (tier: string | null): Tier | null =>
  (TIERS as readonly (string | null)[]).includes(tier) ? (tier as Tier) : null;

/** What a list becomes from an edit. Kind wins; ranked alone comes from a
 *  tab on older code, which can't see tiers, so it never turns a tier list
 *  into a plain one. */
export const kindFrom = (
  input: { kind?: ListKind; ranked?: boolean },
  was: ListKind,
): ListKind => {
  if (input.kind) return input.kind;
  if (input.ranked === undefined) return was;
  if (input.ranked) return "ranked";
  return was === "tier" ? "tier" : "list";
};

/** Best tier first, unplaced last, each tier in the order given. */
export const sortByTier = <T extends { tier: Tier | null }>(games: T[]): T[] => {
  const at = (tier: Tier | null) =>
    tier === null ? TIERS.length : TIERS.indexOf(tier);
  return games
    .map((game, i) => ({ game, i }))
    .sort((a, b) => at(a.game.tier) - at(b.game.tier) || a.i - b.i)
    .map(({ game }) => game);
};

export const toListSummary = (
  row: ListCardRow,
  coverIds: number[],
  covers: Map<number, ListCover>,
  reactions: ReactionState,
): GameListSummary => ({
  id: row.id,
  name: row.name,
  description: row.description,
  visibility: toProfileVisibility(row.visibility),
  colour: row.colour as ProfileAccent | null,
  ranked: row.ranked,
  kind: toListKind(row.kind),
  gameCount: row.game_count,
  ...reactions,
  covers: coverIds.flatMap((id) => covers.get(id) ?? []),
  owner: {
    username: row.owner_username,
    avatarUrl: row.owner_avatar_url,
    accent: row.owner_accent as ProfileAccent,
  },
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});
