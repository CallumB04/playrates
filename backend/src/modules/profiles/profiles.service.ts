import type {
  GameBackdrop,
  MyProfile,
  Paginated,
  Pagination,
  Profile,
  SetProfileBackgroundInput,
  UpdateProfileInput,
} from "@playrates/shared";
import {
  AVATAR_MAX_BYTES,
  AVATAR_PIXELS,
  steamProfileUrl,
  switchFriendCode,
  tiktokUrl,
  twitchUrl,
  youtubeUrl,
  sectionOrder,
} from "@playrates/shared";
import type { BlocksRepository } from "../friends/blocks.repository.js";
import { AppError } from "../../lib/AppError.js";
import { cleanUpload } from "../../lib/cleanUpload.js";
import { paginate, toRange } from "../../lib/pagination.js";
import type { AuthAdmin } from "../../config/authAdmin.js";
import type { AvatarStore } from "../../config/avatarStore.js";
import type { ProfilesRepository } from "./profiles.repository.js";
import type {
  AccountData,
  AccountExportRepository,
} from "./accountExport.repository.js";
import {
  aboutNeedsFriendship,
  aboutVisibilityOf,
  toMyProfile,
  toProfile,
} from "./profiles.mapper.js";

export interface AccountExport extends AccountData {
  exportedAt: string;
  email: string | null;
}

/** What a background is checked against, from the games and logs side. */
export interface BackgroundSource {
  /** The pictures the game offers; throws not found for no such game. */
  backdrops(gameId: number): Promise<GameBackdrop[]>;
  hasLogged(userId: string, gameId: number): Promise<boolean>;
  /** Bought, or worn before backgrounds were bought. */
  owns(userId: string, url: string): Promise<boolean>;
}

/** What a profile change means for email, run after the response. */
export interface ProfileEmailHooks {
  /** The welcome, and joining the news audience. */
  afterOnboarding(userId: string): void;
  /** The news audience follows the news and all switches. */
  afterPrefsChange(userId: string): void;
  afterAccountDeleted(email: string): void;
}

/** Telling the admins, run after the response. */
export interface ProfileAdminHooks {
  /** Someone has finished signing up. */
  afterJoined(username: string): void;
}

const NO_ADMIN_HOOKS: ProfileAdminHooks = { afterJoined() {} };

const NO_BLOCKS: Pick<BlocksRepository, "has" | "hiddenFrom"> = {
  has: async () => false,
  hiddenFrom: async () => new Set(),
};

const NO_EMAIL_HOOKS: ProfileEmailHooks = {
  afterOnboarding() {},
  afterPrefsChange() {},
  afterAccountDeleted() {},
};

export const createProfilesService = (
  repo: ProfilesRepository,
  authAdmin: AuthAdmin,
  avatars: AvatarStore,
  exports: AccountExportRepository,
  backgrounds: BackgroundSource,
  /** Whether two people are friends, for the About fields kept to friends. */
  areFriends: (a: string, b: string) => Promise<boolean>,
  emails: ProfileEmailHooks = NO_EMAIL_HOOKS,
  admins: ProfileAdminHooks = NO_ADMIN_HOOKS,
  blocks: Pick<BlocksRepository, "has" | "hiddenFrom"> = NO_BLOCKS,
  /** Waited for, so what it leaves in the bell is there as the welcome
   *  hands over to it. Never fails the welcome. */
  welcomed: (userId: string) => Promise<void> = () => Promise.resolve(),
) => ({
  /** The caller's own, so it carries their settings. */
  async getById(id: string): Promise<MyProfile> {
    const row = await repo.findById(id);
    if (!row) throw AppError.notFound("Profile");
    return toMyProfile(row);
  },

  /**
   * Closes an account for good. Deletes the auth user, not the profile — the
   * foreign key runs from profiles to auth.users, so going this way cascades
   * through to the logs, reviews and friendships.
   */
  async deleteOwn(id: string): Promise<void> {
    // 404 rather than a silent success if it is already gone.
    const row = await repo.findById(id);
    if (!row) throw AppError.notFound("Profile");
    // First, so a storage failure stops here with the account still whole
    // and the request safe to retry.
    if (row.avatar_url) await avatars.remove(id);
    // Asked before the auth user goes, which takes the address with it.
    const email = await authAdmin.getEmail(id).catch(() => null);
    await authAdmin.deleteUser(id);
    await repo.eraseTraces(id);
    if (email) emails.afterAccountDeleted(email);
  },

  /** A copy of everything held about the caller, for them to keep. */
  async exportOwn(id: string): Promise<AccountExport> {
    const [data, email] = await Promise.all([
      exports.collect(id),
      authAdmin.getEmail(id),
    ]);
    if (!data.profile) throw AppError.notFound("Profile");
    return { exportedAt: new Date().toISOString(), email, ...data };
  },

  /**
   * Replaces the caller's profile picture. The browser crops and compresses
   * before it gets here, so anything that is not already a small WebP or
   * JPEG has come from somewhere other than our own uploader and is refused.
   * What passes is re-encoded to WebP, so only decoded pixels are stored.
   */
  async setAvatar(callerId: string, bytes: Buffer): Promise<MyProfile> {
    if (bytes.length === 0) throw AppError.badRequest("No image was uploaded");
    if (bytes.length > AVATAR_MAX_BYTES) {
      throw AppError.badRequest("That picture is too large");
    }
    const clean = await cleanUpload(bytes, {
      maxEdge: AVATAR_PIXELS,
      maxBytes: AVATAR_MAX_BYTES,
    });
    const url = await avatars.put(callerId, clean);
    return toMyProfile(await repo.update(callerId, { avatar_url: url }));
  },

  /** Back to the generated one. */
  async clearAvatar(callerId: string): Promise<MyProfile> {
    await avatars.remove(callerId);
    return toMyProfile(await repo.update(callerId, { avatar_url: null }));
  },

  /** Anyone's profile, its About fields cut to what this viewer may see. */
  async getByUsername(username: string, viewerId?: string): Promise<Profile> {
    const row = await repo.findByUsername(username);
    if (!row) throw AppError.notFound("Profile");
    const isOwner = row.id === viewerId;
    // Someone who blocked the viewer isn't there for them at all.
    if (viewerId && !isOwner && (await blocks.has(row.id, viewerId))) {
      throw AppError.notFound("Profile");
    }
    const youBlocked =
      viewerId && !isOwner ? await blocks.has(viewerId, row.id) : false;
    // Only worth the lookup when a field kept to friends has something in it.
    const isFriend =
      !isOwner && viewerId !== undefined && aboutNeedsFriendship(row)
        ? await areFriends(row.id, viewerId)
        : false;
    const profile = toProfile(row, Date.now(), { isOwner, isFriend });
    return youBlocked ? { ...profile, blockedByYou: true } : profile;
  },

  async search(
    query: string | undefined,
    pagination: Pagination,
    viewerId?: string,
  ): Promise<Paginated<Profile>> {
    const { from, to } = toRange(pagination);
    const [{ rows, total }, hidden] = await Promise.all([
      repo.search(query, from, to),
      viewerId ? blocks.hiddenFrom(viewerId) : new Set<string>(),
    ]);
    return paginate(
      rows.filter((r) => !hidden.has(r.id)).map((r) => toProfile(r)),
      pagination,
      total,
    );
  },

  async isUsernameAvailable(
    username: string,
    excludingId?: string,
  ): Promise<boolean> {
    return !(await repo.usernameExists(username, excludingId));
  },

  /** Built explicitly rather than spread from the body, so only these fields
   *  can ever be written. */
  async updateOwn(
    callerId: string,
    input: UpdateProfileInput,
  ): Promise<Profile> {
    if (input.username !== undefined) {
      const taken = await repo.usernameExists(input.username, callerId);
      if (taken) {
        throw AppError.conflict(
          "username_taken",
          "That username is already taken",
        );
      }
    }

    const patch: Record<string, unknown> = {};
    if (input.username !== undefined) {
      patch.username = input.username;
      // Keeps the first time, as markOnboarded does.
      const row = await repo.findById(callerId);
      if (row && !row.username_chosen_at) {
        patch.username_chosen_at = new Date().toISOString();
      }
    }
    if (input.bio !== undefined) patch.bio = input.bio;
    if (input.showSexualContent !== undefined) {
      /* Accounts are open from 13: turning these on takes a word that
         they're 18 or over, once, and when is kept. */
      if (input.showSexualContent) {
        const row = await repo.findById(callerId);
        if (!row?.adult_confirmed_at && input.confirmAdult !== true) {
          throw new AppError(
            422,
            "validation_failed",
            "Confirm you’re 18 or over to show these",
          );
        }
        if (!row?.adult_confirmed_at) {
          patch.adult_confirmed_at = new Date().toISOString();
        }
      }
      patch.show_sexual_content = input.showSexualContent;
    }
    if (input.firstName !== undefined) {
      // An empty string is a clear, not a name.
      patch.first_name = input.firstName || null;
    }
    if (input.birthDate !== undefined) patch.birth_date = input.birthDate;
    if (input.timezone !== undefined) patch.timezone = input.timezone;
    if (input.hideOnline !== undefined) {
      patch.hide_online = input.hideOnline;
      patch.online_to_friends = false;
    }
    if (input.onlineVisibility !== undefined) {
      patch.hide_online = input.onlineVisibility !== "everyone";
      patch.online_to_friends = input.onlineVisibility === "friends";
    }
    if (input.showOnLeaderboards !== undefined) {
      patch.show_on_leaderboards = input.showOnLeaderboards;
    }
    if (input.friendRequestsFrom !== undefined) {
      patch.friend_requests_from = input.friendRequestsFrom;
    }
    if (input.hideFromSearch !== undefined) {
      patch.hide_from_search = input.hideFromSearch;
    }
    if (input.profileVisibility !== undefined) {
      patch.profile_visibility = input.profileVisibility;
    }
    if (input.accent !== undefined) patch.accent = input.accent;
    if (input.sectionOrder !== undefined) {
      patch.section_order = sectionOrder(input.sectionOrder);
    }

    // An empty string clears a field, as it does the first name.
    if (input.pronouns !== undefined) patch.pronouns = input.pronouns || null;
    if (input.location !== undefined) patch.location = input.location || null;
    if (input.website !== undefined) patch.website = input.website || null;
    if (input.discord !== undefined) patch.discord = input.discord || null;
    if (input.steam !== undefined) {
      // Stored as the profile's address, whichever form was typed.
      patch.steam = input.steam ? steamProfileUrl(input.steam) : null;
    }
    if (input.psn !== undefined) patch.psn = input.psn || null;
    if (input.xbox !== undefined) patch.xbox = input.xbox || null;
    if (input.switchCode !== undefined) {
      patch.switch_code = input.switchCode
        ? switchFriendCode(input.switchCode)
        : null;
    }
    if (input.riot !== undefined) patch.riot = input.riot || null;
    if (input.epic !== undefined) patch.epic = input.epic || null;
    // Stored as the channel's address, whichever form was typed.
    if (input.tiktok !== undefined) {
      patch.tiktok = input.tiktok ? tiktokUrl(input.tiktok) : null;
    }
    if (input.youtube !== undefined) {
      patch.youtube = input.youtube ? youtubeUrl(input.youtube) : null;
    }
    if (input.twitch !== undefined) {
      patch.twitch = input.twitch ? twitchUrl(input.twitch) : null;
    }
    if (input.aboutVisibility !== undefined) {
      const row = await repo.findById(callerId);
      if (!row) throw AppError.notFound("Profile");
      patch.about_visibility = {
        ...aboutVisibilityOf(row),
        ...input.aboutVisibility,
      };
    }
    // Kept sparse: only the switches someone has touched are stored.
    let newsMoved = false;
    if (input.emailPrefs !== undefined) {
      const row = await repo.findById(callerId);
      if (!row) throw AppError.notFound("Profile");
      const changes = Object.fromEntries(
        Object.entries(input.emailPrefs).filter(([, on]) => on !== undefined),
      ) as Record<string, boolean>;
      patch.email_prefs = { ...(row.email_prefs ?? {}), ...changes };
      newsMoved = "news" in changes || "all" in changes;
    }

    if (Object.keys(patch).length === 0) {
      return this.getById(callerId);
    }

    const updated = toMyProfile(await repo.update(callerId, patch));
    if (newsMoved) emails.afterPrefsChange(callerId);
    return updated;
  },

  /** A picture from a game the caller has logged, and only one that game
   *  offers and they own: anything else would put any URL at all on a
   *  public page, or wear one for free. */
  async setBackground(
    callerId: string,
    { gameId, url, position }: SetProfileBackgroundInput,
  ): Promise<MyProfile> {
    if (!(await backgrounds.hasLogged(callerId, gameId))) {
      throw AppError.forbidden(
        "You can only use pictures from games you’ve logged",
      );
    }
    const offered = await backgrounds.backdrops(gameId);
    if (!offered.some((b) => b.url === url)) {
      throw AppError.validation("That picture isn’t one of this game’s");
    }
    if (!(await backgrounds.owns(callerId, url))) {
      throw new AppError(402, "insufficient_tokens", "Buy that picture first");
    }
    return this.wearBackground(callerId, gameId, url, position);
  },

  /** Puts a picture on, once whoever calls this has checked it's theirs. */
  async wearBackground(
    callerId: string,
    gameId: number,
    url: string,
    position?: number | null,
  ): Promise<MyProfile> {
    return toMyProfile(
      await repo.update(callerId, {
        background_url: url,
        background_game_id: gameId,
        background_position: position ?? null,
      }),
    );
  },

  async clearBackground(callerId: string): Promise<MyProfile> {
    return toMyProfile(
      await repo.update(callerId, {
        background_url: null,
        background_game_id: null,
        background_position: null,
      }),
    );
  },

  /** The first-login welcome has been seen. Keeps the first time it was, so a
   *  second tab closing its copy does not move the date. */
  async markOnboarded(callerId: string): Promise<MyProfile> {
    const row = await repo.findById(callerId);
    if (!row) throw AppError.notFound("Profile");
    if (row.onboarded_at) return toMyProfile(row);
    const updated = toMyProfile(
      await repo.update(callerId, { onboarded_at: new Date().toISOString() }),
    );
    // Every sign-up path ends here, email, Google and Discord alike.
    emails.afterOnboarding(callerId);
    admins.afterJoined(updated.username);
    await welcomed(callerId);
    return updated;
  },

  async heartbeat(callerId: string): Promise<void> {
    await repo.touchLastSeen(callerId);
  },
});

export type ProfilesService = ReturnType<typeof createProfilesService>;
