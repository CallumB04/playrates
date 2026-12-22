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
import type { AdminRepository } from "../admin/admin.repository.js";
import { isWrappedPublished } from "./wrapped.ready.js";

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
  profiles: Pick<ProfilesRepository, "findByUsername" | "findById">,
  gate: ProfileGate,
  canSeeExplicit: (viewerId?: string) => Promise<boolean>,
  settings: Pick<AdminRepository, "getSetting">,
) => {
  const isAdmin = async (viewerId?: string) =>
    !!viewerId && !!(await profiles.findById(viewerId))?.is_admin;

  return {
    /** Part of a profile past its card, so the profile's visibility decides.
     *  Until the year's is published, only an admin sees it, to look it
     *  over: to everyone else it isn't there. */
    async forUsername(
      username: string,
      year: number,
      viewerId?: string,
    ): Promise<Wrapped> {
      if (!isWrappedYear(year, new Date())) throw AppError.notFound("Wrapped");
      if (!(await isWrappedPublished(settings, year))) {
        if (!(await isAdmin(viewerId))) throw AppError.notFound("Wrapped");
      }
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
     * out, whoever ends up looking. Before it's published only an admin gets
     * one, marked a preview so no cache keeps it for anyone else.
     */
    async publicWrapped(
      username: string,
      year: number,
      viewerId?: string,
    ): Promise<(PublicWrapped & { preview: boolean }) | null> {
      if (!isWrappedYear(year, new Date())) return null;
      const preview = !(await isWrappedPublished(settings, year));
      if (preview && !(await isAdmin(viewerId))) return null;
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
        preview,
        avatarUrl: profile.avatar_url,
        art: top ? (top.artUrl ?? top.coverUrl) : null,
        cardTheme: CARD_THEME_KEYS.includes(theme) ? theme : "default",
      };
    },
  };
};

export type WrappedService = ReturnType<typeof createWrappedService>;
