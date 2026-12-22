# Building a post

## Games

Look slugs up rather than guessing them; remakes and ports share titles
(`silent-hill-2--1` is the 2024 remake). Filter on `igdb_id`, or the query
scans the table:

```bash
npx --no-install supabase db query --remote --read-only -o csv "select slug, title, release_date, igdb_rating_count from games where igdb_id is not null and title ilike '%silent hill%' order by igdb_rating_count desc nulls last"
```

If `npx --no-install` refuses because a newer CLI is out, run a cached one
directly: `~/.npm/_npx/*/node_modules/.bin/supabase`. The slugs only feed
the history (`art: { "slug": ... }` on the hook and each item); the
pictures come from "Pictures" below.

## The post file

`"format": "handmade"`. Copy `posts/stardew-beginner-tips.json`. Rules:

- **Copy goes to Callum before scheduling**, and never uses an em dash.
  That includes every aside and caption.
- **`hook.text`**: the hook as a sentence ("6 tips for beginners in
  Stardew Valley"), for the history.
- **`items`**: `{ title, line, art: { slug } }`, in slide order. The
  renderer warns when a title or line isn't on the slides word for word, so
  change both together.
- **`line`**: one sentence, about 60 characters at most.
- **`tiktok.title`**: the hook, plus an emoji if one fits. 90 characters
  at most.
- **`tiktok.description`**: a line that invites a comment, then the push
  in brackets, "(Track your games on our site, playrates.app)", then about
  five hashtags. The account is the site's own (the bio says "from the
  team behind playrates.app"), so the push never says "my" or "I log".
- **`tiktok.time`**: from `npm run tiktok:next`; the renderer refuses a
  time outside 20:00 to 21:30 or off TikTok's five-minute steps.
- **Songs come from games**, both the main pick and the alternative: the
  #1's soundtrack, the game the tips are about, or the genre's best-known
  theme. Never pop songs, edit staples or meme sounds; Callum (2026-10-30):
  "Gamers want songs from games." The sound has to be recognisable from
  the first second: the theme people know, already playing at full
  volume. It doesn't have to be hype (Stardew's overture and Minecraft's
  Sweden work), but a slow intro loses the swipe (Dark Souls' title theme
  and Hollow Knight's main theme did, 2026-11-02). Studio's picker can't
  choose where a song starts, so pick tracks that open on the melody.
- Add the post to `POSTS.md` in the order it goes out:
  `- [ ] [name](posts/name.json) — planned 2026-11-02 20:35`.

## Pictures, slides, render and check

Every picture goes in `posts/<name>/img/`. Where to find them:

- **Key art and screenshots**: IGDB, with the credentials in
  `backend/.env` (none of this touches the RAWG allowance):

  ```bash
  set -a; . <(grep -E "^IGDB_CLIENT_(ID|SECRET)=" backend/.env); set +a
  TOKEN=$(curl -s -X POST "https://id.twitch.tv/oauth2/token?client_id=$IGDB_CLIENT_ID&client_secret=$IGDB_CLIENT_SECRET&grant_type=client_credentials" | node -pe "JSON.parse(require('fs').readFileSync(0)).access_token")
  curl -s https://api.igdb.com/v4/artworks -H "Client-ID: $IGDB_CLIENT_ID" -H "Authorization: Bearer $TOKEN" -d "fields image_id,width,height; where game = <igdb_id>; limit 30;"
  ```

  Full size at `https://images.igdb.com/igdb/image/upload/t_original/<image_id>.jpg`.
- **The game's logo**: Steam's library logo,
  `https://cdn.cloudflare.steamstatic.com/steam/apps/<appid>/logo.png`,
  trimmed with `magick logo.png -trim +repage`. A white one won't read on
  the band; find a dark or coloured version or recolour it.
- **The exact thing a slide talks about** (an item, a boss, a menu, a
  character) and **stickers**: the game's wiki. Fandom wikis, UESP,
  minecraft.wiki and stardewvalleywiki.com all answer the MediaWiki API with
  a browser User-Agent: `api.php?action=parse&page=<Page>&prop=images&format=json`
  lists a page's pictures, and `action=query&titles=File:<name>&prop=imageinfo&iiprop=url|size&format=json`
  gives their URLs. Stickers need real transparency
  (`magick identify -format '%[opaque]'`); item sprites usually have it.

Research agents can gather a post's pictures in parallel: give them the
files needed, the band positions, and the rule to look at every candidate.
Check what comes back yourself: a body in the background of a cooking
shot, a boss from late in the game, a picture too small to fill a slide
(frame it as a `.photo` instead, within the soft-backdrop limit).

Look at every candidate before choosing (`magick a b c -resize x300 +append`
and read the result; `montage` errors on fonts without `-label ''`).
Pixel art scales crisp with `.px`. A portrait slide shows only the middle
third of a landscape picture: aim it with `background-position` and
`background-size: auto <height>px` to zoom.

Lay the slides out in `posts/<name>/slides.html`, one `<section
class="slide" data-name="...">` each. Keep anything that has to be read
above y 1540 and left of x 940, clear of TikTok's caption and rail.

```bash
npm run tiktok -- marketing/tiktok/posts/<name>.json
```

The session scratchpad is wiped between days, so keep any script that lays
out slides in `posts/_build/` (gitignored with the rest of `posts/`).
`shoot.mjs` (phone) and `desk.mjs` (desktop, full page) there take
screenshots of live pages with the repo's Playwright; run them from the repo
root so `playwright` resolves.

A clean run prints **no warnings**. Then look at the slides themselves,
not only the contact sheet: a caption on a light patch, an aside sitting
on the copy, a sticker over the subject, an arrow pointing at nothing.

Send Callum the contact sheets and the copy (asides and captions included),
and get his go-ahead before going to TikTok.
