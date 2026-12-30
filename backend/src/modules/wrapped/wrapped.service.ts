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

  /** Until a year's is published only an admin sees theirs, to look it
   *  over: to everyone else it isn't there. */
  const isOut = async (year: number, viewerId?: string) =>
    isWrappedYear(year, new Date()) &&
    ((await isWrappedPublished(settings, year)) || (await isAdmin(viewerId)));

  return {
    /** Its owner's alone until they share it. Shared, it's part of a profile
     *  past its card, so the profile's visibility still decides. */
    async forUsername(
      username: string,
      year: number,
      viewerId?: string,
    ): Promise<Wrapped> {
      if (!(await isOut(year, viewerId))) throw AppError.notFound("Wrapped");
      const profile = await gate(username, viewerId);
      const isOwner = profile.id === viewerId;
      const shared = await repo.isShared(profile.id, year);
      if (!isOwner && !shared) {
        throw new AppError(
          403,
          "wrapped_private",
          "This Wrapped hasn't been shared",
        );
      }
      const figures = await repo.forYear(
        profile.id,
        year,
        await canSeeExplicit(viewerId),
      );
      const wrapped = toWrapped(profile.username, year, figures);
      return isOwner ? { ...wrapped, shared } : wrapped;
    },

    async setShared(
      userId: string,
      year: number,
      shared: boolean,
    ): Promise<void> {
      if (!(await isOut(year, userId))) throw AppError.notFound("Wrapped");
      await repo.setShared(userId, year, shared);
    },

    /**
     * A Wrapped as its picture shows it: null behind a private or
     * friends-only profile, since pictures travel beyond the site, and null
     * for one too thin to tell. Adult games are always left out, whoever
     * ends up looking. One not shared is drawn for its owner alone, to save;
     * that, and one not published yet, is marked a preview so no cache keeps
     * it for anyone else.
     */
    async publicWrapped(
      username: string,
      year: number,
      viewerId?: string,
    ): Promise<(PublicWrapped & { preview: boolean }) | null> {
      if (!(await isOut(year, viewerId))) return null;
      const profile = await profiles.findByUsername(username);
      if (
        !profile ||
        toProfileVisibility(profile.profile_visibility) !== "everyone"
      ) {
        return null;
      }
      const shared = await repo.isShared(profile.id, year);
      if (!shared && profile.id !== viewerId) return null;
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
        preview: !shared || !(await isWrappedPublished(settings, year)),
        avatarUrl: profile.avatar_url,
        art: top ? (top.artUrl ?? top.coverUrl) : null,
        cardTheme: CARD_THEME_KEYS.includes(theme) ? theme : "default",
      };
    },
  };
};

export type WrappedService = ReturnType<typeof createWrappedService>;
