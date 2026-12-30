import { z } from "zod";
import type { Game } from "./game.js";
import type { ProfileAccent } from "./profileAccent.js";

/** The status as the viewer sees it. Stored as one row plus requested_by;
 *  these three are derived per viewer. */
export const FRIEND_RELATIONS = [
  "friend",
  "request-sent",
  "request-received",
] as const;

export const FriendRelationSchema = z.enum(FRIEND_RELATIONS);
export type FriendRelation = z.infer<typeof FriendRelationSchema>;

export const FriendRequestSchema = z
  .object({
    userId: z.guid(),
  })
  .strict();

/** Who may send someone a friend request. */
export const FRIEND_REQUESTS_FROM = [
  "everyone",
  "friends_of_friends",
  "nobody",
] as const;
export const FriendRequestsFromSchema = z.enum(FRIEND_REQUESTS_FROM);
export type FriendRequestsFrom = z.infer<typeof FriendRequestsFromSchema>;

/** Someone the caller has blocked. */
export interface BlockedUser {
  user: FriendUser;
  blockedAt: string;
}

export const FriendQuerySchema = z.object({
  status: FriendRelationSchema.optional(),
});

export interface FriendUser {
  id: string;
  username: string;
  avatarUrl: string | null;
  /** Colours the generated avatar where there is no picture. */
  accent: ProfileAccent;
  bio: string;
  online: boolean;
}

/** Someone who rates games the way you do. */
export interface TasteMatch {
  user: FriendUser;
  /** Games you have both rated. */
  shared: number;
  /** How close your ratings of them sit, out of 100. */
  agreement: number;
}

/** Someone who plays what you play: games you've both logged, up to five
 *  named, those with a cover first and then those the fewest others share
 *  with you. Public profiles only, adult games never among them, whatever
 *  the viewer has chosen to see. */
export interface SharedPlayer {
  user: FriendUser;
  /** Games you have both played or are playing. */
  shared: number;
  games: SharedGame[];
}

export interface SharedGame {
  id: number;
  title: string;
  coverUrl: string | null;
}

/** Someone to add on the People page: an open profile that would take a
 *  request from the viewer, with nothing between the two of them yet. */
export interface PersonLikeYou {
  user: FriendUser;
  /** Games you both know, up to four of them named. Never an adult one. */
  shared: number;
  games: SharedGame[];
  /** How close your ratings sit, out of 100. Null until there are three
   *  games you've both rated and they're close. */
  agreement: number | null;
  /** The game to stand them on: one you both like, known to be rated for
   *  teenagers or younger. Null where there's none. */
  art: Pick<
    Game,
    "id" | "title" | "coverUrl" | "artworkUrl" | "artTone"
  > | null;
}

/** The People page: the closest match first, then who's new this week. */
export interface PeopleLikeYou {
  people: PersonLikeYou[];
  newMembers: NewMember[];
  /** Who does the most here, for a member nobody matches yet. Left out once
   *  somebody does. */
  active?: ActiveMember[];
}

/** One of the busiest members this month, whom the viewer could add. */
export interface ActiveMember {
  user: FriendUser;
  level: number;
  /** Up to three they like best. Never an adult one. */
  games: SharedGame[];
}

/** Someone who joined this week, for a newcomer's first day on Find
 *  people. Only those whose profile the viewer may see. */
export interface NewMember {
  user: FriendUser;
  joinedAt: string;
}

/** Someone who rated a game highly, with what they gave it. */
export interface GameFan {
  user: FriendUser;
  rating: number;
}

/** The other party is embedded, so a friend list needs no follow-up requests. */
export interface FriendEdge {
  status: FriendRelation;
  user: FriendUser;
  createdAt: string;
}

/** One thing a friend did, for the home feed. A log rather than an event —
 *  there's no event table, and updated_at is close enough. */
export interface FriendActivity {
  logId: number;
  actor: FriendUser;
  game: {
    id: number;
    title: string;
    coverUrl: string | null;
    /** Wide art for a card's backdrop. Absent from an API older than it. */
    artworkUrl?: string | null;
  };
  status: string;
  playedStatus: string | null;
  rating: number | null;
  hoursPlayed: number | null;
  /** The console the log is for, so a second platform reads as one. */
  system: string | null;
  at: string;
}

/** What a relationship looks like from one side. Exported so it's testable —
 *  pending means "sent" to one user and "received" to the other. */
export const relationFor = (
  status: "pending" | "accepted",
  requestedBy: string,
  viewerId: string,
): FriendRelation => {
  if (status === "accepted") return "friend";
  return requestedBy === viewerId ? "request-sent" : "request-received";
};
