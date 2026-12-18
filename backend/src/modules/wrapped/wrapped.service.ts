import {
  CARD_THEME_KEYS,
  isWrappedYear,
  type CardThemeKey,
  type Wrapped,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import type { ProfileGate } from "../profiles/profileGate.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import { toProfileVisibility } from "../profiles/profiles.mapper.js";
import { toWrapped } from "./wrapped.mapper.js";
import type { WrappedRepository } from "./wrapped.repository.js";

/** A Wrapped that may travel beyond the site, with what its picture wears. */
export interface PublicWrapped {
  wrapped: Wrapped;
  avatarUrl: string | null;
  /** The wide art of their top-rated game, behind the picture. */
  art: string | null;
  cardTheme: CardThemeKey;
}

export const createWrappedService = (
  repo: WrappedRepository,
  profiles: Pick<ProfilesRepository, "findByUsername">,
  gate: ProfileGate,
  canSeeExplicit: (viewerId?: string) => Promise<boolean>,
) => ({
  /** Part of a profile past its card, so the profile's visibility decides. */
  async forUsername(
    username: string,
    year: number,
    viewerId?: string,
  ): Promise<Wrapped> {
    if (!isWrappedYear(year, new Date())) throw AppError.notFound("Wrapped");
    const profile = await gate(username, viewerId);
    const figures = await repo.forYear(
      profile.id,
      year,
      await canSeeExplicit(viewerId),
    );
    return toWrapped(profile.username, year, figures);
  },

  /**
   * A Wrapped anyone may see, for the picture and the link preview: null
   * behind a private or friends-only profile, since those travel beyond the
   * site, and null for one too thin to tell. Adult games are always left
   * out, whoever ends up looking.
   */
  async publicWrapped(
    username: string,
    year: number,
  ): Promise<PublicWrapped | null> {
    if (!isWrappedYear(year, new Date())) return null;
    const profile = await profiles.findByUsername(username);
    if (
      !profile ||
      toProfileVisibility(profile.profile_visibility) !== "everyone"
    ) {
      return null;
    }
    const wrapped = toWrapped(
      profile.username,
      year,
      await repo.forYear(profile.id, year, false),
    );
    if (!wrapped.eligible) return null;
    const theme = profile.card_theme as CardThemeKey;
    const top = wrapped.topRated[0];
    return {
      wrapped,
      avatarUrl: profile.avatar_url,
      art: top ? (top.artUrl ?? top.coverUrl) : null,
      cardTheme: CARD_THEME_KEYS.includes(theme) ? theme : "default",
    };
  },
});

export type WrappedService = ReturnType<typeof createWrappedService>;
