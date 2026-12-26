---
name: tiktok-post
description: Make PlayRates TikTok posts end to end in the handmade format, one photo slideshow a day at a random time between 20:00 and 21:30. Check the account for posts that went live, pick a gaming tips topic that suits a slightly funny, human-made slideshow, confirm the hook, every tip and every joke with Callum before making anything, gather pictures of exactly what each slide talks about, lay the slides out by hand with small asides, captions and stickers, render and check them, schedule them in TikTok Studio one post at a time, and track them in the posting checklist. Use when asked for a new TikTok post or list, or to prepare, schedule or post one that already exists.
---

# TikTok post

PlayRates posts to TikTok as **@playratesapp**, a personal account. The
account **started again on 2026-10-30** after TikTok stopped distributing
the first run (the README's "Starting again" has the numbers), and since
**2026-11-01 every post is handmade**, after a post Kat made by hand (her
original PNGs are `posts/elden-ring-beginner-tips/img/kat-*.png`).
Callum's verdict: "absolutely perfect, and exactly what I want." What he
wants:

- **Followers first.** 1,000 unlocks a bio link. Entertainment comes
  before sign-ups: the push is one last slide and a bracket in the
  description.
- **Photo slideshows only**, in the `handmade` format.
- **Looks made by a person, and a little funny.** Pictures of exactly what
  each slide is about, and a few small jokes on top (below), never more
  than the Elden Ring post has.
- **All gaming tips, since 2026-11-02.** Kat's Elden Ring post drew 3,349
  views and 11 comments on its first day, against about 800 for the posts
  before it. Beginner tips, tips for beating a game or a boss, tips about
  one thing in a game ("5 things you're doing wrong in..."). No top-X
  lists, and no general gaming tips: every post is about one game. Each slide needs something to show; a topic with nothing to
  picture is the wrong topic.
- **Callum checks the content first.** Before gathering a single picture,
  send him the hook, every tip (title and line) and every aside and
  caption, and wait for his yes. He knows these games: he cut a tip the
  tutorial already teaches and one that spoiled a later area.
- **One post a day at a different time each evening**, 20:00 to 21:30
  Estonian time.

The generator lives in `marketing/tiktok/`; read its `README.md` first.

- `marketing/tiktok/posts/<name>.json`: the post file (copy, TikTok
  fields, time).
- `marketing/tiktok/posts/<name>/slides.html` and `img/`: the slides, laid
  out by hand on `handmade.css`.
- `marketing/tiktok/POSTS.md`: the checklist, posts in posting order,
  marked scheduled, then ticked with date and link once live.
- `marketing/tiktok/out/<name>/`: `slides/` (just the PNGs to upload),
  `contact-sheet.png`, `posting.md` and `description.txt`.

Posts, their slides and `POSTS.md` are **local and gitignored**. Never
commit them. Changes to the generator, `handmade.css` or this skill are
code: commit and push as usual.

## The format

Before laying anything out, read `reference/format.md`: the hook band, the
item bands, the human bits, the last slide, and the template for a post
about PlayRates itself.

## 0. Check the account first

Every run starts here. Open `https://www.tiktok.com/tiktokstudio/content`
in the browser pane. It lists every post with its views; the table is
virtualised, so scroll its scroll box in steps and read the rows as you go.
Then:

- **Tick what went live** in `POSTS.md` with the date and link
  (`a[href*="/video/"]` in the row; TikTok links photo posts as `/video/`
  too).
- **Watch the views.** A healthy post draws hundreds in its first day,
  mostly For You. A post's analytics page
  (`/tiktokstudio/analytics/<id>`) shows the traffic sources; if a run of
  posts sits in single figures with "playratesapp" as the only search,
  distribution has stopped again. Stop posting and tell Callum before
  making anything.
- **The creator comment.** On each post live since the last run, open it
  and read the comments (`[class*="CommentObjectWrapper"]`; the panel only
  shows with the tab at least 1280px wide, so `resize_window` first and
  open its Comments tab). If there's no
  comment from the account with the post's `pinnedComment`, post it in the
  "Add comment..." box and read the panel to check it went in once.
  Pinning only works in the app: tell Callum which still need pinning.
  If posting it is refused (auto mode blocked it on 2026-12-07), clear the
  box and give Callum a table of post and comment to post and pin in the
  app together.

## 1. Topic

Read `reference/topics.md`. It has what performs, what each tip has to pass,
big release days and how a batch is drafted.

```bash
npm run tiktok:next
```

prints every post so far, then the first free day and a random time in the
window. Then send Callum the hook, the tips and the jokes, and **build
nothing until he says go**. Once he has, fact-check every tip against
sources before gathering pictures, and bring any change back to him.

## 2 to 4. Slugs, the post file, pictures and slides

Read `reference/building.md`: looking slugs up, the post file's rules,
sounds, where pictures come from, and laying out and checking the slides.

```bash
npm run tiktok -- marketing/tiktok/posts/<name>.json
```

A clean run prints no warnings. Look at every slide at full size, not only
the contact sheet. Send Callum the contact sheets and the copy (asides and
captions included), and get his go-ahead before going to TikTok.

## 5. TikTok Studio

Read `reference/studio.md` before opening the upload page, every time: each
rule in it is there because a post was lost or scrambled without it. The
scripted steps are in `studio.js`. The ones that can't be undone:

- One post at a time, 15 minutes between one Schedule and the next upload.
- Uploading files, deleting posts and pinning comments are Callum's to do.
- Press **Schedule** yourself, never **Post**, and never reload or navigate
  away until the page has moved to the post list on its own.
- Read the scheduled row's description back: a scheduled post can't be
  edited.

## 6. After posting

Section 0 ticks posts and checks their comments at the start of the next
run. `POSTS.md` is local, so there's nothing to commit. Remind Callum to
pin the comments (only the app can) and to reply to comments in the first
hour.
