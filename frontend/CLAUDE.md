# Frontend

React 19, Vite, TanStack Query, Tailwind v4. Pages in `src/pages`, shared
pieces in `src/components`, primitives in `src/components/ui`.

## Mobile is not an afterthought

Every feature has to _work_ on a phone, not merely reflow onto one. Build the
mobile behaviour alongside the desktop one, in the same change.

- **Overlays are bottom sheets below `sm`.** `ui/Popup` already does this;
  reach for it rather than hand-rolling a dialog.
- **Nothing important sits behind hover.** A touch screen cannot hover, and
  there are no `@media (hover)` queries here. Anything revealed on hover needs
  a standing equivalent below `sm`.
- **44px minimum for anything tappable.** Where the control should stay small
  visually, grow the hit area instead of the glyph:
  `relative before:absolute before:-inset-2 before:content-['']`.
- **Form fields use the page's own sizes** (`text-body-sm`), phones included.
  iOS Safari zooms the page in on focus below 16px and never zooms back out;
  `public/viewport-init.js` stops that by pinning `maximum-scale=1` on iOS
  only, where pinch-zoom still works. Do not reach for `text-base` on a field.
- **Type steps down on a phone.** The display tokens clamp to smaller minimums,
  and a fixed size (`text-[28px]`) gets a smaller phone value with the larger
  one from `sm:`. Check 375px for anything that reads as shouting.
- **`dvh`, not `vh`**, for anything sized to the viewport. `vh` measures
  against the viewport with the browser chrome retracted.
- Primary actions go full width on a phone: `w-full sm:w-auto`.
- Game covers go three to a row at most on a phone (`grid-cols-3`, more
  from `sm:`); four were too small to know or to tap. Gaming 25 is the one
  exception: a 5×5 whose shape is the point.
- A page's sections are a `ui/TabRow`: one row of tabs that scrolls on a
  phone, with an arrow at each end that has more past it, as the profile,
  Settings, Admin and the Shop do.
- Check 375px before calling it done. Watch for horizontal overflow: `html`
  sets `overflow-x: hidden`, which hides overflow rather than preventing it, so
  it will not show up in a screenshot: compare `scrollWidth` to `clientWidth`.
- Check popups and sheets at 200% zoom too (about 320 by 256 CSS px). A
  pinned header and footer give way at short heights; otherwise the content
  between them shrinks to a strip.

## Styling

Tailwind v4, configured entirely in `src/styles/theme.css`; there is no
`tailwind.config`. Use the semantic tokens (`text-content-secondary`,
`bg-surface-raised`, `border-subtle`, `shadow-plate`), never raw palette
values or stock Tailwind colours. Brand-coloured text is `text-brand-text`,
never `text-brand`, which fails contrast. Dark is the default and both themes
must work; `/admin/design` renders the component library. Dark stays the
default even when the system asks for light: it's what the site is built
for (decided in December 2026; don't propose following the system).

One type scale, in `styles/theme.css`, so pages match: `text-title` for the
page, `text-section` for its sections, `text-heading` for a card or panel,
`text-name` for the thing a row is about, then body 16, body-sm 14, label 13,
label-sm 12. Say more with weight and colour before reaching for a size of
its own; a `text-[…px]` is for art and heroes only.

The logo is `ui/Wordmark` (the name with the ring as its P) or `/favicon.svg`
as a tile; never type the name beside the mark. In the name the P takes the
letters' colour with a gold dot, never purple, which reads as "layRates" when
small; purple is for the mark by itself. Its shape lives once, in
`shared/src/brand.ts`, and `npm run brand-assets -w frontend` draws the
pictures from it. Gold (`accent`) is for what's earned and for PlayRates' own
news, with `accent-ink` on an `accent-fill`; ordinary highlights are the
brand purple. Levels, XP, streaks and rewards are always that gold: XP in
`accent-content`, anything filled in with `earned-fill`, and the `gold`
button only for taking in something just earned (the chest, a new level),
never to spend or go somewhere. Hype's flames, warnings and "Playing" stay
orange, and Mastered keeps its trophy and its own darker gold. `ui/BrandPattern` is the logo repeated, for where a page or
card about PlayRates itself has no game's art to stand on (`BrandBackdrop`
behind a page); never behind a member's or a game's own things. The full kit
is in `marketing/brand`. The logo draws itself with `<Wordmark drawn>` and
`logo-draw-once` (arriving) or `logo-draw-again` (already there): once, never
looping, and behind `whenSettled` where the page is still loading. Headings
are `font-display` (Readex Pro), the rest is Geist.

Layers stack page, then popover, then overlay, then toast. A toast sits
above every overlay, so an error raised inside a popup can be read rather
than blurred behind its backdrop.

A file that exports a component exports only components, or editing it
reloads the whole page instead of hot-swapping it (lint warns). Helpers,
hooks, constants and class builders go in a `.ts` file beside it:
`ui/buttonClass.ts` beside `ui/Button.tsx`, `contexts/AuthContext.tsx` (the
context and `useAuth`) beside `contexts/AuthProvider.tsx`.

`cn()` joins classes without merging them, so a class passed in beside a
default leaves both and the stylesheet picks. Extend a primitive with a named
variant or tone instead of overriding it at the call site.

## Use the primitives

- `ui/Button` / `buttonClass` (on a `Link`): variants `primary`, `secondary`,
  `outline`, `ghost`, `danger`; sizes up to `touch` (48px). Pressed actions
  are rounded rectangles; pills are toggles or counts.
- **No new pills.** A label, tag or status (a kind, a stage, "Winner", a
  countdown) is `ui/Tag`: a rectangle with 6px corners (`rounded-xs`), never
  `rounded-full`, and not `rounded-sm` either, whose 10px makes anything
  under about 30px tall a pill. A
  circle is only for something round: an avatar, a medal, a tick, a dot. A
  thing to mark on a cover (a winner, a favourite) is a medal on its top
  edge, as Gaming 25 crowns its favourite.
- `ui/Card` / `cardClass` with its tones, `Panel` and `AsideCard`; the rules
  for which surface fits what are in `Card.tsx`. A page's own header never
  sits in a card, and a page has one `feature` card at most.
- `ui/Popup` for every popup, so they all read as one thing: the frame
  draws the heading, the close and the footer. Give it a `title`, an
  `eyebrow` or `blurb` if it has one, and its actions as `footer`. Only a
  popup about one game gets `art` (and the game's `cover`); the rest have a light in their `tone` instead, red for what
  can't be undone. `ui/Modal` sits underneath, used directly only by the
  four with designs of their own: logging in, the welcome, a level up and
  the bell's phone sheet.
- A popup holding unsaved input asks before it closes, by Cancel, the close
  button, Escape or a swipe: `ConfirmPopup` with "Keep editing" first. An
  Escape that a control inside it handled (a dropdown closing) never also
  closes the popup. Testers lost whole reviews to a stray Escape.
- `ui/ConfirmPopup` for every "are you sure", `ui/Dropdown` for every
  select, `ui/SegmentedChoice` for a short fixed set of options,
  `ui/Toggle` for on and off.
- A filter people may want more than one of (consoles, genres, endings)
  uses `Dropdown`'s `values`: a name still picks one alone, its tick box
  adds it. The API takes them as `a,b` (`listQuery` in `shared`), matching
  any, and still reads one value as before.
- Every dropdown has a visible label, one of two ways. In a form, a sheet or
  a popover, a `Field` label above it, as in the shelf's Filters. Standing
  alone in a toolbar, its `lead` inside it, before the value ("Sort by",
  "Genre"), with "All" rather than "All genres". Size it for the options
  people will pick at every width, without making it huge: a rare,
  very long name ("Hack and slash/Beat 'em up") can be cut short, as the
  menu shows it whole.
- `ui/EmptyPlate` and `EmptyNote` for empty states, `ui/Skeleton` while
  loading, `components/SignUpPlate` where a page needs an account. A section
  that fills from activity (matches, suggestions, a feed) has something
  useful on a newcomer's first day, not only an empty note: on Find people
  that is new members and people who logged the same games.
- A game's art behind a card goes through `game/ArtBackdrop`, on a card
  that is `relative isolate overflow-hidden`. It fades the art itself; a
  fading layer laid over the art lets a light rim of it show round the
  rounded corners, as the two are clipped one at a time.

## Accessibility

- Every control shows focus: the base `:focus-visible` ring in `theme.css`,
  or the component's own `focus-visible:outline-*`. Never remove an outline
  without replacing it.
- Icon-only controls have an `aria-label`; decorative icons are
  `aria-hidden`. Where colour carries meaning, words or `sr-only` text carry
  it too. The phone's tab bar is icons alone, its words `sr-only` (chosen
  in December 2026: the words made it look cheap).
- A control repeated per item names its item: "Reply to apexsam26",
  "Accept kaiclutch’s request", "Add Hades II to your wishlist". A list of
  twenty "Reply" buttons is useless by ear.
- Never a button inside a link. A card's cover and title are one link; its
  actions sit beside it, reachable without hover. After an action taken from
  a list, the list holds its order (update the item in place) until the next
  filter change or visit, so nothing moves under the pointer.
- Current place in a nav is `aria-current`. Dialogs come from `Popup` (on
  `Modal`), which labels itself, traps Tab, closes on Escape and hands focus
  back. While one is open the app behind it is `inert`, so focus that falls
  to the body can't wander out, and a dialog with steps moves focus to each
  new step's heading.
- A popover that's portalled (the reaction picker, menus) moves focus into
  itself when it opens and back to its trigger when it closes; arrows move
  between its options. Portalling must never take it out of the keyboard's
  reach.
- Anything that drags can be moved without dragging: a sheet with the
  moves (`RankedList`, `TierBoard`), and from the keyboard by structure,
  not by where things sit on screen (Space lifts, arrows step by row and
  place, Space drops, Escape puts back), so an empty row is never skipped.
  Focus follows the item it moved, and each step is announced.
- Every search-and-pick list follows the APG combobox pattern: the active
  option resets when the results change and is always highlighted, hover
  moves it only when the pointer really moves, an exact title match ranks
  first, and each game shows its year. Enter must add what was typed, not
  the game under a resting cursor.
- Pictures members upload get a description (the editor asks for one);
  covers use the game's title.
- A list or grid of covers arrives with `stagger`, not its own delays, and a
  page through `PageIn`; neither plays on a page come back to.
- New animations are `--animate-*` tokens added to the reduced-motion list in
  `theme.css` (the logo's `logo-draw-*` utilities have a rule of their own); motion driven from JS checks `usePrefersReducedMotion`.
- The app moves focus to `<main>` on navigation and has a skip link; a new
  layout keeps both.

## Performance

- Pages are `lazy()` in `App.tsx`. Heavy popups and editors load when opened
  (`LazyRichTextEditor`, the log editor in `LogFlow`), prefetched with
  `whenIdle` if they're likely.
- The first load is held to the budget in `scripts/bundle-budget.mjs`
  (`npm run size` after a build). A new dependency on the first page needs a
  reason.
- Game art goes through `GameCover` (srcset, lazy, async decoding, never an
  empty `src`) or `igdbSized()` at the size it's shown. Only the one cover
  above the fold gets `priority`.
- Requests whose answer is the same for every visitor pass
  `anonymous: true`, so the CDN can serve them.

## Data

- All data comes through the API: `api/endpoints/*.ts` on `api/client.ts`,
  whose errors are `ApiError`. Never `fetch` the API directly, and never
  query Supabase from the browser: it's for sign-in only.
- Query keys live in `api/queryKeys.ts`, nested so a prefix invalidates the
  family. Hooks live in `hooks/queries/use<Domain>.ts`; mutations invalidate
  by prefix, and optimistic updates roll back from `onMutate`'s snapshot.

## Saving

The persona test of December 2026 lost more trust here than anywhere:
ratings, games and friend requests vanished without a word.

- Every failed save tells the person, through the default error toast or
  the caller's own message. Never `void` a `mutateAsync` or swallow a
  `catch`. The words come from one place, which turns a 429 or being offline
  into plain English, never "Request failed with status code 429".
- A control that changes continuously (a rating meter, a stepper, arrow
  keys on a slider) saves once, when it's committed or after a pause, and
  sends only the last value. One request per step trips the write limit and
  can land out of order, saving an in-between score.
- A step in a flow that saves doesn't move on past a failed save. It keeps
  what was entered and offers Try again in place. A secondary action that
  would drop what was entered ("Skip") says so or asks first.
- A one-time flag that gates a whole-screen moment (onboarded, a level-up
  seen) is retried until it saves and remembered locally meanwhile, so one
  failed request never replays the welcome or the popup.
- An effect never fires a mutation whose own result can fire it again;
  fire it on an event, or once per opening.

## Celebrations

One action raises one toast at most (XP, a task and a badge from the same
save are one toast), and no more than two show at once. A level-up shows
once, for every level gained together ("Level 3 to 5"), at a pause: never
on a fresh page load, within a beat of a click, or over another popup.
Members can turn celebrations down. The everyday reactions (Upvote, Love,
LOL, GG, Fire) are never locked; levels and the shop unlock the novelty
ones.

## Numbers

Counts go through one plural helper, never a hard-coded "s". Ratings go
through `formatRating`, never `toFixed(2)` ("10.00/10"). A missing figure
is the en dash, never 0: an average of no ratings is "–", not "0.0".

## Pages and links

- Each page calls `usePageMeta` with what the server's head says, `noindex`
  included (see the root `CLAUDE.md` for the server side).
- A link written for every reader, like one in the patch notes, uses `/me/...`
  (`/me/lists`, `/me/games?type=wishlist`, `/me?edit=profile`) to reach the
  reader's own profile. Signed out, it asks them to sign up.
- A page that needs an account shows `SignUpPlate` or an `EmptyPlate` with a
  way to sign in, not a silent redirect.

## Errors and the app shell

- Each page renders inside an `ErrorBoundary` keyed to the path, which
  reports to the API and reloads into a new build when a chunk has gone.
  Caught errors that matter go through `reportError`.
- Offline, the app is read-only. `public/sw.js` keeps the build's files
  (listed in `asset-manifest.json`; their names change with their contents;
  `build/offlineFiles.ts` leaves out the admin's pages and other alphabets)
  and a copy of the last page, which every route shares; pages still come
  from the network first, so a deploy is never held back. It never caches
  API responses: `app/persistCache.ts` keeps the signed-in member's queries
  in IndexedDB for a week, per member and build, and clears them on log-out.
  A new query family that's a search or someone else's view of the site is
  left out of `isKept`.
- Every change is refused while offline, in `api/client.ts`, so nothing
  queues to land later. The banner (`layout/OfflineBanner`) says why, the
  log flow explains instead of opening the editor, and an error toast raised
  offline says it was for being offline.
- Push notifications open same-origin links only.
- No `dangerouslySetInnerHTML` or `innerHTML` (lint enforces it). Member text
  renders through React, rich text through `RichTextView`.

## Tests

Tests sit beside the source. `renderWithProviders(ui, { route })` from
`src/test/renderWithProviders.tsx`; the API is MSW (`src/test/msw`), and an
unhandled request fails the test. Coverage thresholds apply to `src/lib`,
`src/hooks` and each page's `lib/`.
