import {
  alertEmail,
  announcementEmail,
  friendAcceptedEmail,
  firstFortnightEmail,
  friendRequestEmail,
  giftEmail,
  inviteActiveEmail,
  inviteJoinedEmail,
  milestoneEmail,
  patchNotesEmail,
  replyEmail,
  streakEmail,
  welcomeEmail,
  wishlistReleaseEmail,
  wrappedNewsEmail,
  type EmailLinks,
  type FortnightThing,
  type RenderedEmail,
} from "../../src/modules/email/email.templates.js";
import type { SiteWrapped } from "../../src/modules/wrapped/wrapped.mapper.js";

const box = (id: string) =>
  `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${id}.jpg`;

const art = (id: string) =>
  `https://images.igdb.com/igdb/image/upload/t_1080p/${id}.jpg`;

/** The whole site's year, as public.site_wrapped might find it. */
export const SAMPLE_SITE_YEAR: SiteWrapped = {
  members: 903,
  totalMembers: 1284,
  gamesPlayed: 15032,
  gamesFinished: 6120,
  hoursPlayed: 402118,
  months: [820, 910, 1040, 980, 1010, 1190, 1320, 1250, 1100, 1480, 1630, 2302],
  topGame: {
    id: 259435,
    title: "Hades II",
    coverUrl: box("coaknx"),
    members: 412,
  },
};

/** Real covers, so a preview looks like the email a member gets. */
export const SAMPLE_GAMES = {
  hades2: { id: 259435, title: "Hades II", coverUrl: box("coaknx") },
  silksong: {
    id: 258659,
    title: "Hollow Knight: Silksong",
    coverUrl: box("cobebu"),
  },
  clair: {
    id: 258466,
    title: "Clair Obscur: Expedition 33",
    coverUrl: box("co9gam"),
    artUrl: art("scsoe2"),
  },
  eldenRing: { id: 258334, title: "Elden Ring", coverUrl: box("co4jni") },
  balatro: { id: 258778, title: "Balatro", coverUrl: box("co9f4g") },
  astroBot: { id: 259442, title: "Astro Bot", coverUrl: box("coba3k") },
  ds2: {
    id: 259835,
    title: "Death Stranding 2: On the Beach",
    coverUrl: box("co9ipx"),
  },
  kcd2: {
    id: 259015,
    title: "Kingdom Come: Deliverance II",
    coverUrl: box("co8qmv"),
  },
  splitFiction: { id: 259082, title: "Split Fiction", coverUrl: box("co95gf") },
  mhWilds: {
    id: 260616,
    title: "Monster Hunter Wilds",
    coverUrl: box("co904o"),
  },
} as const;

const G = SAMPLE_GAMES;

export interface EmailSample {
  /** A file-safe name. */
  key: string;
  name: string;
  /** What sends it, for the before and after document. */
  trigger: string;
  email: RenderedEmail;
}

/**
 * Every email the API builds, with the content a member would really see:
 * the previews render these, and the template tests run their checks over
 * every one, so a new template joins both by being added here.
 */
export const emailSamples = (links: EmailLinks): EmailSample[] => [
  {
    key: "friend-request",
    name: "Friend request",
    trigger: "Someone sends you a friend request",
    email: friendRequestEmail(
      { actor: "halcyon", actorAvatar: null, recipient: "tester" },
      links,
    ),
  },
  {
    key: "friend-accepted",
    name: "Friend request accepted",
    trigger: "Someone accepts your friend request",
    email: friendAcceptedEmail({ actor: "halcyon", actorAvatar: null }, links),
  },
  {
    key: "reply",
    name: "Reply",
    trigger: "Someone replies to you in a community thread",
    email: replyEmail(
      {
        actor: "halcyon",
        actorAvatar: null,
        threadId: 115,
        threadTitle: "Is Silksong harder than the first one?",
        messageId: 902,
        excerpt:
          "Honestly the difficulty spike after Act 1 is the point. Once you get the pogo timing down, the bosses start to feel fair.",
      },
      links,
    ),
  },
  {
    key: "gift",
    name: "Gift",
    trigger: "A friend sends you something from the shop",
    email: giftEmail(
      {
        giver: "halcyon",
        giverAvatar: null,
        item: "frame_neon",
        recipient: "tester",
      },
      links,
    ),
  },
  {
    key: "invite-joined",
    name: "Invite joined",
    trigger: "Someone signs up from your invite link",
    email: inviteJoinedEmail(
      { username: "marlowe", xp: 300, tokens: 50 },
      links,
    ),
  },
  {
    key: "invite-active",
    name: "Invite got going",
    trigger: "Someone you invited logs enough games to count",
    email: inviteActiveEmail(
      { username: "marlowe", xp: 250, tokens: 50 },
      links,
    ),
  },
  {
    key: "milestone-review",
    name: "Milestone: review reactions",
    trigger: "Your review reaches a reaction milestone",
    email: milestoneEmail(
      {
        milestone: 25,
        subject: {
          kind: "review",
          gameId: G.clair.id,
          reviewId: 41,
          gameTitle: G.clair.title,
          coverUrl: G.clair.coverUrl,
          artUrl: G.clair.artUrl,
        },
      },
      links,
    ),
  },
  {
    key: "milestone-message",
    name: "Milestone: message reactions",
    trigger: "Your community message reaches a reaction milestone",
    email: milestoneEmail(
      {
        milestone: 10,
        subject: {
          kind: "message",
          threadId: 115,
          messageId: 880,
          threadTitle: "Is Silksong harder than the first one?",
          excerpt:
            "The Act 3 bosses are the best in the genre and I will not be taking questions.",
        },
      },
      links,
    ),
  },
  {
    key: "milestone-list",
    name: "Milestone: list loves",
    trigger: "Your list reaches a love milestone",
    email: milestoneEmail(
      {
        milestone: 50,
        subject: {
          kind: "list",
          listId: 12,
          listName: "Cosy games for a rainy weekend",
          username: "tester",
        },
      },
      links,
    ),
  },
  {
    key: "streak",
    name: "Streak at risk",
    trigger:
      "Your weekly streak is about to end (reminders are off by default)",
    email: streakEmail({ weeks: 6, shield: false, day: "Monday" }, links),
  },
  {
    key: "wrapped-ready",
    name: "Wrapped is ready",
    trigger:
      "Wrapped opens for the year: one broadcast to everyone with news emails on",
    email: wrappedNewsEmail({ year: 2026, site: SAMPLE_SITE_YEAR }, links),
  },
  {
    key: "wishlist-one",
    name: "Wishlist release: one game",
    trigger: "A game on your wishlist comes out today",
    email: wishlistReleaseEmail(
      { games: [G.hades2], username: "tester" },
      links,
    ),
  },
  {
    key: "wishlist-many",
    name: "Wishlist release: several games",
    trigger: "Several games on your wishlist come out today",
    email: wishlistReleaseEmail(
      { games: [G.silksong, G.ds2, G.kcd2], username: "tester" },
      links,
    ),
  },
  {
    key: "welcome",
    name: "Welcome",
    trigger: "You finish signing up",
    email: welcomeEmail({ username: "tester", firstName: "Sam" }, links),
  },
  ...(
    [
      [
        "question",
        "no answer yet",
        "Day 1, 3, 7 or 14: you haven’t said what you came for",
        { kind: "question" },
      ],
      [
        "carry-on",
        "carry on",
        "Day 1: you stopped part way through the welcome",
        { kind: "carry_on" },
      ],
      [
        "rate",
        "rate your games",
        "Day 3 or 7: you came to log games, and some have no rating",
        { kind: "rate", games: 4 },
      ],
      [
        "log",
        "log a few more",
        "Day 3 or 7: you came to log games, and have rated all of them",
        { kind: "log" },
      ],
      [
        "spin",
        "the random picker",
        "Day 3 or 7: you came to sort out your backlog",
        { kind: "spin", games: 12 },
      ],
      [
        "backlog",
        "an empty backlog",
        "Day 7: you came to sort out your backlog, and it’s empty",
        { kind: "backlog" },
      ],
      [
        "wishlist",
        "a wishlisted game",
        "Day 3 or 7: you came to find something new",
        { kind: "wishlist", game: G.hades2 },
      ],
      [
        "suggestion",
        "a game to try",
        "Day 3 or 7: you came to find something new, with nothing out on your wishlist",
        { kind: "suggestion", game: G.astroBot },
      ],
    ] as [string, string, string, FortnightThing][]
  ).map(([key, name, trigger, thing]) => ({
    key: `fortnight-${key}`,
    name: `First two weeks: ${name}`,
    trigger: `${trigger} (only if you ticked for tips)`,
    email: firstFortnightEmail({ username: "tester", thing }, links),
  })),
  {
    key: "fortnight-last",
    name: "First two weeks: the last one",
    trigger:
      "Day 14: you haven’t been in for a week (only if you ticked for tips)",
    email: firstFortnightEmail(
      {
        username: "tester",
        thing: { kind: "spin", games: 12 },
        last: true,
      },
      links,
    ),
  },
  {
    key: "announcement",
    name: "Announcement",
    trigger: "An admin sends news (only to members who ticked the box)",
    email: announcementEmail(
      {
        tone: "celebration",
        title: "PlayRates turns one",
        body: "A year ago this was a spreadsheet. Today it’s home to thousands of logs, reviews and lists, and a community that argues about Hollow Knight more than we expected.\n\nThank you for being here. As a small thank you, everyone gets a [free card theme](/shop) this week.",
        link: "/shop",
      },
      links,
    ),
  },
  {
    key: "patch-notes",
    name: "Patch notes",
    trigger:
      "An admin announces a release (only to members who ticked the box)",
    email: patchNotesEmail(
      {
        subject: "New patch notes: v1.2.1",
        title: "v1.2.1",
        doc: { type: "doc", content: [] },
        note: {
          title: "v1.2.1",
          intro: null,
          items: [
            {
              kind: "feature",
              text: "Send feedback from the footer or your settings.",
              link: null,
            },
            {
              kind: "improvement",
              text: "A new logo, and gold for the things you’ve earned.",
              link: null,
            },
            {
              kind: "improvement",
              text: "The first page you open loads sooner.",
              link: null,
            },
            {
              kind: "improvement",
              text: "Game pages put the scores, critics and time to beat in one place.",
              link: null,
            },
            {
              kind: "improvement",
              text: "Upcoming games run month by month.",
              link: "/upcoming",
            },
            {
              kind: "improvement",
              text: "Events, lists, reviews and friends are easier to read.",
              link: null,
            },
            {
              kind: "improvement",
              text: "Find people shows which games you share.",
              link: null,
            },
            {
              kind: "improvement",
              text: "Patch notes start with the newest release.",
              link: null,
            },
            {
              kind: "improvement",
              text: "Lists say what type they are: list, ranked or tier.",
              link: null,
            },
            {
              kind: "improvement",
              text: "Long threads load more as you scroll.",
              link: null,
            },
            {
              kind: "improvement",
              text: "Event pages show each event’s logo.",
              link: "/events",
            },
            {
              kind: "fix",
              text: "“Hide when I’m online” now covers everywhere your status could show.",
              link: null,
            },
            {
              kind: "fix",
              text: "People you’ve blocked no longer appear anywhere on the site.",
              link: null,
            },
            {
              kind: "fix",
              text: "Closing an editor with unsaved work asks first.",
              link: null,
            },
            {
              kind: "fix",
              text: "Pages that fail to load say so, and let you try again.",
              link: null,
            },
            {
              kind: "fix",
              text: "Your account export includes more of your data.",
              link: null,
            },
            {
              kind: "fix",
              text: "If a game log can’t be saved, it tells you why.",
              link: null,
            },
          ],
          outro: null,
        },
        link: "/community/thread/7#message-41",
      },
      links,
    ),
  },
  {
    key: "alert",
    name: "Admin alert",
    trigger: "A scheduled job fails (admins only)",
    email: alertEmail(
      {
        kind: "job",
        job: "Nudges",
        failures: [
          {
            part: "Tidying old logs",
            message: "prune_old_rows timed out after 8s",
          },
        ],
      },
      links.site,
    ),
  },
];
