import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PatchNoteKind, RichTextDoc } from "@playrates/shared";
import {
  announcementEmail,
  endDay,
  streakEmail,
  friendRequestEmail,
  giftEmail,
  giftItemName,
  giftPath,
  inviteActiveEmail,
  inviteJoinedEmail,
  milestoneEmail,
  patchNotesEmail,
  replyEmail,
  welcomeEmail,
  wishlistReleaseEmail,
  wrappedNewsEmail,
  type EmailLinks,
  type RenderedEmail,
} from "../../src/modules/email/email.templates.js";
import {
  richTextToEmailHtml,
  richTextToEmailText,
} from "../../src/modules/email/email.richText.js";
import { emailSamples, SAMPLE_SITE_YEAR } from "../helpers/emailSamples.js";

const links: EmailLinks = {
  site: "https://playrates.test",
  unsubscribe: "https://playrates.test/unsubscribe?t=TOKEN",
  settings: "https://playrates.test/settings?section=emails",
};

const EVIL = `<script>alert("x")</script>`;

const TEMPLATES = join(import.meta.dirname, "../../../supabase/templates");

/** Every email, with a member-written value full of markup wherever one
 *  can go. */
const everyEmail = (): [string, RenderedEmail][] => [
  [
    "friend request",
    friendRequestEmail(
      { actor: EVIL, actorAvatar: null, recipient: "me" },
      links,
    ),
  ],
  [
    "reply",
    replyEmail(
      {
        actor: EVIL,
        threadId: 3,
        threadTitle: EVIL,
        messageId: 9,
        excerpt: EVIL,
      },
      links,
    ),
  ],
  [
    "gift",
    giftEmail(
      { giver: EVIL, giverAvatar: null, item: "frame_neon", recipient: "me" },
      links,
    ),
  ],
  [
    "invite joined",
    inviteJoinedEmail({ username: EVIL, xp: 300, tokens: 50 }, links),
  ],
  [
    "invite active",
    inviteActiveEmail({ username: EVIL, xp: 250, tokens: 50 }, links),
  ],
  [
    "wishlist",
    wishlistReleaseEmail(
      { games: [{ id: 1, title: EVIL, coverUrl: null }], username: "me" },
      links,
    ),
  ],
  ["welcome", welcomeEmail({ username: "me", firstName: EVIL }, links)],
  [
    "announcement",
    announcementEmail(
      { tone: "update", title: EVIL, body: EVIL, link: null },
      links,
    ),
  ],
  [
    "patch notes",
    patchNotesEmail(
      {
        subject: "New patch notes",
        title: EVIL,
        doc: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: EVIL }] },
          ],
        },
        link: "/community/thread/7#message-41",
      },
      links,
    ),
  ],
];

describe("email templates", () => {
  it.each(everyEmail())(
    "escapes what members wrote in the %s email",
    (_, email) => {
      expect(email.html).not.toContain("<script>");
      expect(email.html).toContain("&lt;script&gt;");
    },
  );

  it.each(everyEmail())("gives the %s email its ways out", (_, email) => {
    expect(email.html).toContain(links.unsubscribe);
    expect(email.html).toContain(links.settings);
    expect(email.text).toContain(links.unsubscribe);
    expect(email.text).toContain(links.settings);
  });

  it.each(everyEmail())(
    "links the %s email only to absolute addresses",
    (_, email) => {
      const hrefs = [...email.html.matchAll(/href="([^"]*)"/g)].map(
        (m) => m[1]!,
      );
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) expect(href).toMatch(/^(https:|mailto:)/);
    },
  );

  it("calls every way out of the welcome email all emails", () => {
    const email = welcomeEmail({ username: "me", firstName: null }, links);
    expect(email.html).toContain("Turn off all emails");
    expect(email.subject).toBe("Welcome to PlayRates");
    expect(email.html).toContain("Welcome to PlayRates, me");
    expect(email.html).toContain("https://playrates.test/user/me/gaming-25");
  });

  it("sends a friend request to the recipient's own requests", () => {
    const email = friendRequestEmail(
      { actor: "ana", actorAvatar: "https://cdn.test/a.webp", recipient: "bo" },
      links,
    );
    expect(email.subject).toBe("ana sent you a friend request");
    expect(email.html).toContain(
      'href="https://playrates.test/user/bo/friends"',
    );
    expect(email.html).toContain('src="https://cdn.test/a.webp"');
  });

  it("says why a reply reached them, in the subject and the title", () => {
    const reply = (reason?: "reply" | "thread" | "conversation") =>
      replyEmail(
        {
          actor: "ana",
          threadId: 3,
          threadTitle: "Best RPG",
          messageId: 9,
          excerpt: "Agreed",
          reason,
        },
        links,
      );
    expect(reply().subject).toBe("ana replied to you in Best RPG");
    expect(reply("thread").subject).toBe("ana replied in your thread Best RPG");
    expect(reply("thread").html).toContain("ana replied in your thread</h1>");
    expect(reply("conversation").subject).toBe("ana also replied in Best RPG");
  });

  it("lands a reply on the message itself", () => {
    const email = replyEmail(
      {
        actor: "ana",
        threadId: 3,
        threadTitle: "Best RPG",
        messageId: 9,
        excerpt: "Agreed",
      },
      links,
    );
    expect(email.html).toContain(
      "https://playrates.test/community/thread/3#message-9",
    );
    expect(email.subject).toBe("ana replied to you in Best RPG");
  });

  it("names a gift as the shop does, and sends it where it's used", () => {
    expect(giftItemName("frame_neon")).toBe("the Neon frame");
    expect(giftItemName("streak_shield")).toBe("a spare streak shield");
    expect(giftItemName("no_such_item")).toBe("something from the shop");
    expect(giftPath("slot_pinned_review", "bo")).toBe(
      "/user/bo?edit=pinned_reviews",
    );
    expect(giftPath("slot_showcase", "bo")).toBe(
      "/user/bo/badges?edit=showcase",
    );
    expect(giftPath("slot_pinned_list", "bo")).toBe(
      "/user/bo?edit=pinned_lists",
    );
    expect(giftPath("streak_shield", "bo")).toBe("/progress#streak");
    expect(giftPath("colour_ember", "bo")).toBe("/progress#name");
    expect(giftPath("frame_neon", "bo")).toBe("/progress#frame");
    expect(giftPath("react_hype", "bo")).toBe("/shop#reaction");
    expect(giftPath("no_such_item", "bo")).toBe("/shop");
  });

  it("says what an invite paid", () => {
    expect(
      inviteActiveEmail({ username: "cy", xp: 250, tokens: 50 }, links).text,
    ).toContain("250 XP and 50 tokens");
    const joined = inviteJoinedEmail(
      { username: "cy", xp: 300, tokens: 50 },
      links,
    ).text;
    expect(joined).toContain("300 XP and 50 tokens");
    expect(joined).not.toContain("games");
  });

  it("names a lone release, and counts several", () => {
    const one = wishlistReleaseEmail(
      {
        games: [
          { id: 4, title: "Hades II", coverUrl: "https://images.test/c.jpg" },
        ],
        username: "bo",
      },
      links,
    );
    expect(one.subject).toBe("Hades II is out today");
    expect(one.html).toContain('href="https://playrates.test/game/4"');
    expect(one.html).toContain('src="https://images.test/c.jpg"');

    const two = wishlistReleaseEmail(
      {
        games: [
          { id: 4, title: "Hades II", coverUrl: null },
          { id: 5, title: "Silksong", coverUrl: null },
        ],
        username: "bo",
      },
      links,
    );
    expect(two.subject).toBe("2 games on your wishlist are out today");
    expect(two.html).toContain("https://playrates.test/game/5");
    expect(two.html).toContain(
      "https://playrates.test/user/bo/games?type=wishlist",
    );
  });

  it("opens every email with the same banner, whatever it's about", () => {
    for (const { key, email } of emailSamples(links)) {
      const banner = email.html.match(/<img [^>]*\/email\/hero-[^>]*>/g);
      // The wide one, and the phone's, which stays hidden until it's needed.
      expect(banner, key).toHaveLength(2);
      expect(banner![0], key).toContain('height="104"');
      expect(banner![1], key).toContain('-phone.png" width="360"');
      expect(email.html, key).toContain(
        '<!--[if !mso]><!--><span class="pr-hero-phone" style="display:none;',
      );
    }
  });

  it("shows a scene from a reviewed game, or its cover where it has none", () => {
    const review = (artUrl: string | null) =>
      milestoneEmail(
        {
          milestone: 25,
          subject: {
            kind: "review",
            gameId: 4,
            reviewId: 9,
            gameTitle: "Hades II",
            coverUrl: "https://images.test/c.jpg",
            artUrl,
          },
        },
        links,
      ).html;
    expect(review("https://images.test/wide.jpg")).toContain("wide.jpg");
    expect(review("https://images.test/wide.jpg")).not.toContain("c.jpg");
    expect(review(null)).toContain("images.test/c.jpg");
  });

  it("doesn't repeat a milestone's title under it", () => {
    const list = milestoneEmail(
      {
        milestone: 50,
        subject: { kind: "list", listId: 1, listName: "Cosy", username: "bo" },
      },
      links,
    );
    const body = list.html.slice(list.html.indexOf("</h1>"));
    expect(body).not.toContain("50");
    expect(body).toContain("https://playrates.test/user/bo/lists/1");
  });

  it("draws each release's cover with its name, up to nine", () => {
    const release = (n: number, coverUrl: string | null) =>
      wishlistReleaseEmail(
        {
          games: Array.from({ length: n }, (_, i) => ({
            id: i + 1,
            title: `Game ${i + 1}`,
            coverUrl,
          })),
          username: "bo",
        },
        links,
      );
    const cover = "https://images.test/c.jpg";
    const covers = (n: number) =>
      release(n, cover).html.match(/images\.test\/c\.jpg/g);
    expect(covers(4)).toHaveLength(4);
    expect(covers(12)).toHaveLength(9);
    // The rest are in the plain text, and a press away.
    expect(release(12, cover).text).toContain("Game 12:");
    // No cover: the name still leads to the game.
    const bare = release(3, null).html;
    expect(bare).toContain('href="https://playrates.test/game/3"');
    expect(bare).toContain("Game 3");
  });

  it("makes an announcement's in-app links absolute and leaves others be", () => {
    const email = announcementEmail(
      {
        tone: "warning",
        title: "Downtime",
        body: "See [the notes](/community) or [status](https://status.test).\nThanks",
        link: "/settings",
      },
      links,
    );
    expect(email.subject).toBe("Downtime");
    expect(email.html).toContain('href="https://playrates.test/community"');
    expect(email.html).toContain('href="https://status.test"');
    expect(email.html).toContain('href="https://playrates.test/settings"');
    expect(email.html).toContain("<br>Thanks");
    expect(email.text).toContain(
      "the notes (https://playrates.test/community)",
    );
  });

  it("leaves the button off an announcement with no link", () => {
    const email = announcementEmail(
      { tone: "info", title: "Hi", body: "Just saying.", link: null },
      links,
    );
    expect(email.html).not.toContain("Take a look");
  });

  it("puts a patch notes entry in the email under its own title", () => {
    const doc: RichTextDoc = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "v1.1 Lists" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Lists are here." }],
        },
      ],
    };
    const email = patchNotesEmail(
      {
        subject: "New patch notes: v1.1 Lists",
        title: "v1.1 Lists",
        doc,
        link: "/community/thread/7#message-41",
      },
      links,
    );
    expect(email.subject).toBe("New patch notes: v1.1 Lists");
    // The heading is the title, not said twice.
    expect(email.html.match(/v1\.1 Lists/g)).toHaveLength(2); // <title> and <h1>
    expect(email.html).toContain("Lists are here.");
    expect(email.html).toContain(
      "https://playrates.test/community/thread/7#message-41",
    );
  });

  const release = (kinds: PatchNoteKind[]) =>
    patchNotesEmail(
      {
        subject: "New patch notes: v1.3",
        title: "v1.3",
        doc: { type: "doc", content: [] },
        note: {
          title: "v1.3",
          intro: null,
          items: kinds.map((kind, i) => ({
            kind,
            text: `Change ${i + 1}.`,
            link: null,
          })),
          outro: null,
        },
        link: "/community/thread/7#message-41",
      },
      links,
    );
  const shown = (kinds: PatchNoteKind[]) =>
    release(kinds).html.match(/Change \d+\./g);

  it("shows the first of each kind of change, then the second of each", () => {
    const long = release([
      ...["improvement", "improvement", "improvement"],
      ...["fix", "fix", "fix", "other", "feature"],
    ] as PatchNoteKind[]);
    // One new, two improved, one fixed, one other: grouped, new first.
    expect(long.html.match(/Change \d+\./g)).toEqual([
      "Change 8.",
      "Change 1.",
      "Change 2.",
      "Change 4.",
      "Change 7.",
    ]);
    expect(long.html).toContain("See all 8 changes");
    expect(long.text).toContain("- New: Change 8.");
    expect(long.text).not.toContain("Change 3.");
  });

  it("fills up with one kind of change where that's all there is", () => {
    expect(shown(Array(9).fill("improvement"))).toHaveLength(5);
    expect(release(["fix", "fix"]).html).toContain("Read on PlayRates");
  });

  it("uses no em dashes anywhere", () => {
    for (const [, email] of everyEmail()) {
      expect(email.subject + email.html + email.text).not.toContain("—");
    }
  });
});

describe("every email as a member gets it", () => {
  const samples = emailSamples(links).map((s) => [s.name, s.email] as const);

  it.each(samples)(
    "keeps the %s email well under Gmail's clipping size",
    (_, email) => {
      // Gmail cuts a message off past 102KB of HTML, ways out and all.
      expect(Buffer.byteLength(email.html)).toBeLessThan(60_000);
    },
  );

  it.each(samples)(
    "gives the %s email one button, drawn for Outlook too",
    (_, email) => {
      expect(email.html.match(/class="pr-btn"/g)).toHaveLength(1);
      expect(email.html.match(/<v:roundrect/g)).toHaveLength(1);
    },
  );

  it.each(samples)(
    "gives every picture in the %s email a size, words and an https home",
    (_, email) => {
      expect(email.html).not.toContain("<svg");
      for (const [img] of email.html.matchAll(/<img [^>]*>/g)) {
        expect(img).toMatch(/ alt="[^"]+"/);
        expect(img).toMatch(/ width="\d+"/);
        expect(img).toMatch(/ src="https:\/\//);
      }
    },
  );

  it.each(samples)(
    "opens the %s email with its inbox line and a dark version",
    (_, email) => {
      expect(email.html).toMatch(/<div style="display:none;[^"]*">[^<&]{10,}/);
      expect(email.html).toContain("@media (prefers-color-scheme: dark)");
    },
  );

  it.each(samples)("writes the %s email without an em dash", (_, email) => {
    expect(email.subject + email.html + email.text).not.toContain("—");
  });

  it.each(samples)(
    "writes the %s email with curly apostrophes, never straight ones",
    (_, email) => {
      expect(email.subject + email.text).not.toMatch(/[A-Za-z]'[A-Za-z]/);
    },
  );

  it("loads the email's own pictures from wherever it's told", () => {
    const html = friendRequestEmail(
      { actor: "ana", actorAvatar: null, recipient: "bo" },
      { ...links, assets: "http://localhost:5173" },
    ).html;
    expect(html).toContain('src="http://localhost:5173/email/hero-purple.png"');
    expect(html).toContain(
      "url(http://localhost:5173/email/fonts/geist.woff2)",
    );
  });
});

describe("the auth emails Supabase sends", () => {
  const templates = readdirSync(TEMPLATES).filter((f) => f.endsWith(".html"));

  it.each(templates)("keeps %s on the new layout, with no em dash", (file) => {
    const html = readFileSync(join(TEMPLATES, file), "utf8");
    expect(html).not.toContain("—");
    expect(html).toContain("pr-card");
    expect(html).toMatch(/\{\{ \.\w+ \}\}/);
  });

  it.each(templates.filter((f) => !f.includes("notification")))(
    "sends %s's one button to Supabase's own link",
    (file) => {
      const html = readFileSync(join(TEMPLATES, file), "utf8");
      expect(html).toContain('class="pr-btn" href="{{ .ConfirmationURL }}"');
      expect(html).toContain("works for an hour");
    },
  );
});

describe("rich text in an email", () => {
  const doc: RichTextDoc = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "New" }],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Bold", marks: [{ type: "bold" }] },
          { type: "text", text: " and " },
          {
            type: "text",
            text: "slanted",
            marks: [{ type: "italic" }, { type: "underline" }],
          },
          { type: "hardBreak" },
          { type: "text", text: "the end is " },
          { type: "text", text: "a twist", marks: [{ type: "spoiler" }] },
          {
            type: "text",
            text: " really",
            marks: [{ type: "spoiler" }, { type: "bold" }],
          },
        ],
      },
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "One" }] },
            ],
          },
          {
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "Two" }] },
              {
                type: "orderedList",
                attrs: { start: 3 },
                content: [
                  {
                    type: "listItem",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Three" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: "image",
        attrs: { src: "https://cdn.test/i.webp", alt: "A <b>map</b>" },
      },
      { type: "image", attrs: { src: "https://cdn.test/j.webp" } },
      { type: "paragraph" },
    ],
  };

  it("keeps headings, marks, breaks and lists", () => {
    const html = richTextToEmailHtml(doc);
    expect(html).toContain("<h3");
    expect(html).toContain("<strong>Bold</strong>");
    expect(html).toContain("<u><em>slanted</em></u>");
    expect(html).toContain("<br>the end is ");
    expect(html).toMatch(
      /<ul[^>]*><li[^>]*>One<\/li><li[^>]*>Two<br><ol start="3"/,
    );
  });

  it("hides a run of spoiled words behind one placeholder", () => {
    const html = richTextToEmailHtml(doc);
    expect(html).not.toContain("twist");
    expect(html.match(/\[spoiler\]/g)).toHaveLength(1);
  });

  it("says what a picture showed, rather than showing it", () => {
    const html = richTextToEmailHtml(doc);
    expect(html).not.toContain("<img");
    expect(html).toContain("<em>A &lt;b&gt;map&lt;/b&gt;</em>");
  });

  it("writes the same as plain text, lists marked", () => {
    expect(richTextToEmailText(doc)).toEqual([
      "New",
      "",
      "Bold and slanted\nthe end is [spoiler]",
      "",
      "- One\n- Two\n  3. Three",
      "",
      "A <b>map</b>",
    ]);
  });

  it("can leave out the heading that is already the title", () => {
    expect(richTextToEmailHtml(doc, { skipFirstHeading: true })).not.toContain(
      "<h3",
    );
    expect(richTextToEmailText(doc, { skipFirstHeading: true })[0]).toBe(
      "Bold and slanted\nthe end is [spoiler]",
    );
  });
});

describe("reminders", () => {
  it("names the day in the member's own zone", () => {
    // Monday 00:00 in London is still Sunday in New York.
    expect(endDay("2026-11-02T00:00:00.000Z", "Europe/London")).toBe("Monday");
    expect(endDay("2026-11-02T00:00:00.000Z", "America/New_York")).toBe(
      "Sunday",
    );
    expect(endDay("2026-11-02T00:00:00.000Z", "Not/AZone")).toBe("Monday");
  });

  it("says a shield will cover the week when one would", () => {
    const email = streakEmail(
      { weeks: 4, shield: false, day: "Monday" },
      links,
    );
    expect(email.subject).toBe("Your 4 week streak needs something by Monday");
    expect(email.text).toContain(
      "Log, rate, review or post anything to keep it.",
    );
  });
});

describe("patchNotesEmail from a note", () => {
  it("lists the changes new first, each named by kind, links made absolute", () => {
    const email = patchNotesEmail(
      {
        subject: "New patch notes: v1.1.2",
        title: "v1.1.2",
        doc: { type: "doc", content: [] },
        note: {
          title: "v1.1.2",
          intro: "A big one.",
          items: [
            { kind: "fix", text: "Fixed <it>.", link: null },
            { kind: "feature", text: "Steam import", link: "/settings" },
          ],
          outro: "Thanks for playing.",
        },
        link: "/community/thread/1",
      },
      links,
    );
    expect(email.html).toContain('href="https://playrates.test/settings"');
    expect(email.html).toContain("Fixed &lt;it&gt;.");
    // By kind, as the page lists them: the feature first, though written second.
    expect(email.html.indexOf(">New<")).toBeLessThan(
      email.html.indexOf(">Fixed<"),
    );
    expect(email.text.indexOf("- New:")).toBeLessThan(
      email.text.indexOf("- Fixed:"),
    );
    expect(email.text).toContain("- Fixed: Fixed <it>.");
    expect(email.text).toContain(
      "- New: Steam import (https://playrates.test/settings)",
    );
    expect(email.text).toContain("A big one.");
    // The closing message comes after the changes, in both.
    expect(email.html.indexOf("Thanks for playing.")).toBeGreaterThan(
      email.html.indexOf("Steam import"),
    );
    expect(email.text.indexOf("Thanks for playing.")).toBeGreaterThan(
      email.text.indexOf("Steam import"),
    );
  });
});

describe("the top of every email", () => {
  it("opens with the title, with no small capitals label above it", () => {
    for (const { key, email } of emailSamples(links)) {
      const top = email.html.slice(0, email.html.indexOf("<h1"));
      expect(top, key).not.toContain("text-transform:uppercase");
    }
  });
});

describe("the Wrapped email", () => {
  const empty = {
    members: 0,
    totalMembers: 0,
    gamesPlayed: 0,
    gamesFinished: 0,
    hoursPlayed: 0,
    months: Array.from({ length: 12 }, () => 0),
    topGame: null,
  };

  it("leads with the title, then the whole site's year", () => {
    const { html, text } = wrappedNewsEmail(
      { year: 2026, site: SAMPLE_SITE_YEAR },
      links,
    );
    expect(html.indexOf("PlayRates Wrapped 2026 is ready")).toBeLessThan(
      html.indexOf("PlayRates in 2026"),
    );
    expect(html).toContain("402,118");
    expect(html).toContain("Busiest month: December");
    expect(html).toContain("https://playrates.test/game/259435");
    expect(text).toContain(
      "PlayRates in 2026: 402,118 hours played between 1,284 members, 15,032 games played and 6,120 finished.",
    );
    expect(text).toContain("The game most of you played: Hades II.");
    expect(html).not.toContain("???");
  });

  it("thanks everyone in the first year only", () => {
    const first = wrappedNewsEmail(
      { year: 2026, site: SAMPLE_SITE_YEAR },
      links,
    );
    const later = wrappedNewsEmail(
      { year: 2027, site: SAMPLE_SITE_YEAR },
      links,
    );
    expect(first.text).toContain("first couple of months of PlayRates");
    expect(later.text).not.toContain("Merry Christmas");
    expect(later.text).not.toContain("Callum");
  });

  it("leaves the card out of a year with nothing in it, and a top game only one member played", () => {
    expect(
      wrappedNewsEmail({ year: 2026, site: empty }, links).html,
    ).not.toContain("PlayRates in 2026");
    const lone = wrappedNewsEmail(
      {
        year: 2026,
        site: {
          ...SAMPLE_SITE_YEAR,
          topGame: { ...SAMPLE_SITE_YEAR.topGame!, members: 1 },
        },
      },
      links,
    );
    expect(lone.html).not.toContain("The game most of you played");
  });

  it("counts every member, not only those with a dated game", () => {
    const { html, text } = wrappedNewsEmail(
      {
        year: 2026,
        site: { ...SAMPLE_SITE_YEAR, members: 50, totalMembers: 75 },
      },
      links,
    );
    expect(html).toContain(">75</p>");
    expect(html).not.toContain(">50</p>");
    expect(text).toContain("between 75 members");
  });

  it("leaves the card out when under half the members have a dated game", () => {
    const site = { ...SAMPLE_SITE_YEAR, totalMembers: 75 };
    const few = wrappedNewsEmail(
      { year: 2026, site: { ...site, members: 6 } },
      links,
    );
    expect(few.html).not.toContain("PlayRates in 2026");
    expect(few.text).not.toContain("PlayRates in 2026");
    expect(few.text).not.toContain("how the whole of PlayRates did");
    expect(few.html).toContain("See your PlayRates Wrapped");
    const half = wrappedNewsEmail(
      { year: 2026, site: { ...site, members: 38 } },
      links,
    );
    expect(half.html).toContain("PlayRates in 2026");
  });

  it("draws a top game without a cover as a title alone", () => {
    const { html } = wrappedNewsEmail(
      {
        year: 2026,
        site: {
          ...SAMPLE_SITE_YEAR,
          topGame: { ...SAMPLE_SITE_YEAR.topGame!, coverUrl: null },
        },
      },
      links,
    );
    expect(html).toContain("The game most of you played");
    expect(html).not.toContain('alt="Hades II"');
  });
});
