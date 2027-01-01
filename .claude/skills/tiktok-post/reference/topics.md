# Topic

```bash
npm run tiktok:next
```

prints every post on `POSTS.md` with its hook and games, then the first
free day and a random time in the window. Use that time unless Callum
gives one.

Read the whole history first: never repeat a hook, vary the game and genre,
and never post the same game two days running (Callum, 2026-11-19). Vary the kind of
tips too. Lean on the calendar (horror at Halloween, a big release day). Aim
at games with huge audiences (Minecraft, Elden Ring, GTA, Fortnite,
Pokémon, Skyrim, Stardew) as well as lists that start arguments in the
comments. Before settling on one, sketch each slide's picture and its joke;
if three slides have neither, pick another topic.

What has worked, by Studio's numbers (re-check them each run, and keep the
`tiktok-what-performs` memory up to date): "N mistakes everyone makes in
[game]" is the strongest format (Skyrim mistakes 46K, Skyrim more mistakes
31K in 3 days, Witcher 3 mistakes 30K), then "N tips for beginners in" (Elden
Ring 52K) and "N things [game] never tells you" (Elden Ring 14K, and the best
follower gain of its week). Part 2s and 3s of a hit keep working, most of all
for Skyrim. Breakouts sit at 35% or more watched in full, but the game's
audience matters as much: GTA 6 mistakes held 34% and still drew 1K, because
this account's viewers are fantasy, Souls and medieval fans. Dependable games:
Skyrim, Elden Ring, The Witcher 3, Bloodborne, Dark Souls, then KCD2 and Clair
Obscur. Stalls (mostly under 2K): GTA after its launch week, Persona, Hollow
Knight and Silksong, Stardew, Minecraft, RDR2, boss guides, hidden-things
lists and the site promo. Callum leans souls, fantasy and medieval.

### Every post is about one game

Callum dropped general gaming tips on 2026-12-26 (settings, Steam sale,
backlog, new console, New Year's resolutions): they drew 295 to 2.8K views
and no new followers on the two checked, against 8K to 50K for the good game
posts. The new console post was watched in full by 7.9% and the backlog post
by 20.8%, against 40.2% for KCD2 never-tells the same week. Don't propose
them again. A calendar idea (New Year, a sale) has to be about one game.

Most posts go to the games that work: Skyrim, The Witcher 3, Elden Ring and
KCD2, the medieval and fantasy end. **At least one post a week is a game we
haven't done** (Callum, 2026-12-26): mostly the same genres, sometimes
further out (open world, other RPGs) where the audience may cross over.
Judge it on its first days before giving it a second post.

It works: in the week of 26 December 2026 the two new games, Hogwarts Legacy
(82K in two days) and Cyberpunk 2077 (38K), beat every third post on the
regulars (11K to 14K), so each got a mistakes post the week after.

Follow what's popular too, as with GTA 6 at launch. When planning a week,
check Steam's top sellers and the release calendar for a new game, an
update, a show or a sale that has people playing one game right now.

**To try** (offer these when planning a week, and take them off once made):

- Kingdom Come: Deliverance, the first game, a couple of times over
  January 2027 (beginner tips went out on the 4th). It came up in a comment, and KCD2 already does well (Callum,
  2026-12-27). Check every tip is about the first game: guides mix the two up.

### Big releases

A big release changes the plan on the day. Launch logistics (storage,
pre-load, bonuses) stop mattering once it's out: on 2026-11-19 Callum had
the GTA 6 launch post unscheduled for tips built from what reviewers and
day-one guides were saying, then a secrets post a few days later. Fresh
coverage is thin and full of fakes (pre-launch "secrets" listicles, other
games' easter eggs passed off as new), so mark each claim solid or thin,
hedge the thin ones ("may"), keep spoilers out of a game that's only just
out, and re-check before building a post planned days ahead.

Five to eight tips (not always six), each a short `title` (four or five
words) and one `line` the viewer can act on. A good five beats a forced
eight: never pad a list. Boss guides only for bosses known to be hard
(Tree Sentinel, Malenia, Maliketh, Radahn), not ones like Margit. No trivia
that helps nobody ("the game can pause"). No game Callum hasn't played
and can't check (Baldur's Gate 3 for now). Even a beginner post needs
tips most players don't already know: on 2026-11-02 Callum pulled a Minecraft post of "don't dig
straight down, sleep the first night" basics. Every tip has to be true and
checkable: write only what you're sure of, and list anything approximate
for Callum to check. Skip what the game's tutorial already teaches, and
anything that spoils the story, an area or a boss a beginner hasn't
reached (track and file names can spoil too). Before proposing, go through
every tip asking "would a player learn this in the first few minutes?":
Callum cut two Silksong tips (Bind heals, Hornet pogos diagonally) as
first-minute knowledge. Fans of a series like a nod to the earlier games
where one fits: Shakra's singing next to Cornifer's humming, Andre turning
up again in Dark Souls III.

When Callum asks for a batch researched first ("iterate until you're
happy"), send research agents out per post for about eight candidates each,
checked against two sources and against what's already been posted, then
pick the best and bring him finished drafts. Check against the game's
current version: The Witcher 3's Remastered update (2026-09-29) rebuilt the
skill tree, and a KCD2 patch changed stolen items.

**Big batches (a week or more) run as drafts.** Write the shared rules once
in `posts/_build/BRIEF.md` (copy, research, picture and output rules; reuse
and update it rather than repeating them in every prompt), then send one
agent per two posts to research the tips AND gather the pictures. Each agent
writes `posts/_build/drafts/<name>.json` (hook, title, description, pinned
comment, sound, and per item the title, line, aside, caption, sources and a
note on where the subject sits in its picture) and fills `posts/<name>/img/`.
Then lay each post out with `bd(name, hook_bg, [(bg, extra, band), ...],
outro_bg, ...)` from `posts/_build/build5.py`, which reads the copy from the
draft, in a small `posts/_build/<name>.py`. Agents can be lost if Claude Code
exits: check which drafts and img folders exist, then resume each agent with
SendMessage rather than starting it again.

Before calling a batch built, run `posts/_build/dups.sh <post-name> ...`
(separate arguments, not one quoted string): it hashes every picture in
every post (cached in `posts/_build/.hashes`) and prints any that repeat.
On 2026-12-11 agents working in parallel picked the same Steam screenshots
for different posts, and three "new" Skyrim shots had already been used.
Big-type covers (`.big`, 92px) run under TikTok's rail past about 18
characters a line: break the hook with `<br>` and set
`.band .big { font-size: 68px to 76px }` through `bd(..., css=...)`. Write a
review file of every post's copy from the drafts (`out/REVIEW-<date>.md`) and
send it with the contact sheets.

Callum may say "build them out and then I will decide" (2026-12-11): then
build every post from the drafts and send him the copy and the contact sheets
together; nothing goes to TikTok until he's approved both.

Then send Callum the hook, the six tips and the jokes, and build nothing
until he says go. Once he has, fact-check every tip against sources (a
research agent with web search, a wiki and a guide per claim) before
gathering pictures. The RDR2 check found three of six lines wrong or
misleading. Bring any change back to him before it goes on a slide; he
hasn't played every game and relies on this.
