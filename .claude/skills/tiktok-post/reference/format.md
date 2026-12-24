# The format

Read `posts/stardew-beginner-tips/slides.html` and look at Kat's
`posts/elden-ring-beginner-tips/img/kat-*.png` before laying out a new
post; copy the Stardew page and change everything.

- **Hook**: the most recognisable picture of the game there is (key art,
  the title screen, the cover). A see-through white band across it with
  the lead ("6 tips for beginners in") and the **game's real logo**, and
  the PlayRates mark (`.mark`, the site's `favicon.svg`) small in the lower
  left, about 40px clear of the band and never touching it. It can sit
  somewhere else when the picture needs it, but not in a corner, where some
  phones cut it off (Callum, 2026-12-25). The renderer warns about both.
  A post across many games has no logo: put the hook in `.big` type.
  The band must never cover the hook's character or main subject. Keep it
  at its usual height (the default `top`, just above the head, as in the
  Elden Ring, Stardew and Skyrim posts) or lower, never up by the top edge
  where some phones crop it, and move the picture instead: a larger
  `background-size` with `background-position: x 0%` drops the subject
  below the band (Callum, 2026-11-05).
- **Each item**: the band at the top with a big number alternating iris and
  gold (`.num`, `.num.gold`), the title, and one grey line. Behind it a
  picture of **what the tip is about** (the horse for "get your horse", the
  smithing stones for "upgrade your weapon"), never a generic screenshot.
- **Full-bleed pictures by default.** Fill the slide with the picture, and
  move the band rather than covering a face or the thing the tip is about.
  An item band can sit at the top (`top: 262px`) or lower down (up to about
  `top: 1060px`, so its copy stays above y 1540), and the hook band can move
  down too (the RDR2, Elden Ring and Skyrim part 2 hooks sit at `top: 1060px`).
  The hook is always one full picture with the band on it, never a framed
  `.photo` or a blurred backdrop. On the tip slides the blurred backdrop with a `.photo`
  on it (`.bg.soft`) is only for a picture that can't fill a portrait slide well: one or two slides in
  a post at most, never two in a row (Callum, 2026-11-09). Look at every
  slide at full size for a covered face or key object before calling it
  done.
- **What stays the same** across posts is the hook band (lead and logo) and
  the numbered tip bands. Everything on the pictures can be the post's own:
  try a new small idea when it's funny, but don't overdo it.
- **The human bits**, spread out, not on every slide:
  - an `.aside`: a small purple bracket beside the copy ("(Trust me)",
    "(ask me how I know)"), only where it's actually a joke, never as
    decoration. Place each one where it sits naturally in that band, after
    the word it's reacting to or in a gap the copy leaves, never the same
    corner on every slide (Callum, 2026-11-05);
  - a `.cap`: a short white lowercase caption on the picture, tilted, often
    with an `.arrow` doodle pointing at the thing ("evil guy you don't want
    to meet straight away", "me at 1:59am, nowhere near my bed"). The arrow
    has to land exactly on what it points at; check it on the full-size
    slide, not the contact sheet;
  - a `.sticker`: an item sprite or cutout dropped on the picture (carrots
    on Torrent, strawberries at the Egg Festival), with `.spark` glows now
    and then.
  Jokes stay gentle and about the game. Puns are welcome. Kat's Elden
  Ring post is the ceiling: two asides, three captions and one sticker
  across six tips. A sticker that shows the item a tip names (the Quill,
  the markers) is a picture, not a joke.
- **Last slide**: "Now you're ready for [logo]", then the purple push with
  the address set as `<span class="url">playrates.app</span>`, a gold
  aside (`.aside.gold`) inside the band ("(pretty please!!!)"), and the full
  PlayRates name with two sparks under the band: `.wordmark`, from
  `marketing/brand/logos/wordmark/white-gold`, over a part of the picture
  dark enough for white (Callum, 2026-12-25).

### A post about PlayRates itself

`posts/playrates-why` (2026-11-23, "5 reasons to track your games on
PlayRates") is the template, after three rounds with Callum:

- **Cover**: the hook band with the PlayRates wordmark
  (`marketing/brand/logos/wordmark/ink-gold-on-light/playrates-wordmark-ink-gold-on-light.png`), over the signed-out home page
  pasted in as a desktop screenshot with the phone version beside it in a
  dark bezel (`.photo.phone`). Not a pile of game covers.
- **Behind every slide, game art**, dimmed (`.bg.art { filter:
  brightness(0.6) }`), never a flat colour. Each tip slide pastes one
  screenshot on it as a `.photo`, and each slide shows a different kind of
  thing: a shelf close-up, the hype-sorted backlog, the whole Gaming 25
  page with its heading, an events page, the Player card. Desktop reads
  better than phone for grids.
- **Sell it to someone who's never heard of it**: pick what's distinctive
  (hype flames, Gaming 25, events, levels and badges) and screens dense
  enough to show it.
- **Only what anyone can see.** Shoot the live site signed out, from
  Callum's public profile (`calbgyn`), never the About card (name,
  location, links) and nothing from other members. His Player card is
  public by design: `https://playrates.app/api/v1/progress/calbgyn/card.png`.
- **Last slide**: plain. "It's free. Start yours at playrates.app", the
  mark and sparks, no covers.
- Screenshots are full of text, so this post's bands are nearly opaque
  (`rgb(255 255 255 / 0.95)`).
