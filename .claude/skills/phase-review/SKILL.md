---
name: phase-review
description: Build a batch of PlayRates work and show it to Callum one phase at a time, on a single private page with real before and after pictures, which Callum answers in chat by number, until they're happy with all of it. Use when Callum asks to build a version, a project or a list of tickets and see the result, says "phase 1", "next phase", "I've looked at the document", "show me the before and afters", or wants a review document of what was built. Not for ideas that aren't built yet (ui-proposals).
---

# Phase review

Callum gives a list. You build all of it, then one page shows what changed.
They talk through it in chat, usually dictated and in order ("1.1", "1.2"),
that becomes the next phase, and so on until everything is right. The page is for looking, not reading: pictures first, a
sentence or two each, questions at the end. It has no buttons, boxes or
comment fields to answer in, ever: Callum asked for them to go.

`ui-proposals` is the other one: mock-ups to say yes to before anything is
built. This one shows what's really in the branch.

`S` is this folder. `R` is `.reviews/<review>` (the version, such as
`.reviews/v1.2.1`), which git ignores. Each phase works in `R/phase-<n>/`.

## 1. Before building

- Read each ticket in Linear and move it to In Progress. The project's name
  is the version.
- Write `R/phase-<n>/shots.json` and **take the before pictures first**. Once
  it's built they're hard to get back.
- Save questions as they come up; don't stop for them. Pick the sensible
  answer, build that, and ask on the page. Only stop for something that can't
  be undone.

## 2. Build

Everything on the list, on the version's branch, by the rules in the
CLAUDE.md files, with the full checks passing at the end. A small commit per
ticket. Callum reads new wording in the pictures, so it gets no list of its
own (see `words` below). Nothing goes
live, and no migration is applied to the live database: that's the release.

## 3. Pictures

```bash
node S/shoot.mjs R/phase-1 before
node S/shoot.mjs R/phase-1 after            # --only=menu,tasks to redo some
```

`shots.json` is a list:

```json
[
  { "id": "tasks", "path": "/progress", "crop": { "css": "#tasks" } },
  { "id": "menu", "path": "/", "sizes": ["d"], "steps": [{ "click": { "role": "button", "name": "Account menu" } }] },
  { "id": "welcome", "file": ".email-previews/welcome.html", "before": { "file": "R/phase-1/old/welcome.html" } }
]
```

- `who`: a seeded account (`tester` unless you say), or `out` for a visitor.
- `sizes`: `d` (1280) and `m` (375). Both, unless the change is only on one.
- `steps`: `click`, `hover`, `fill` (with `value`), `press`, `scrollTo`,
  `wait` (ms). A target is `{role, name}`, `{text}`, `{label}` or `{css}`,
  plus `nth` and `exact`.
- `crop`: a target (with `pad`). Crop to a small change, with enough round it
  to know the page. `height` cuts a long page. `screen: true` takes only what
  fits on the screen, for a popup or a sheet.
- An email's banner and fonts load from the site, so something must be serving
  `frontend/public` on :5173 or they come out blank.
- `theme: "light"`, `file` for a page on disk such as an email, `before:
  false` for something new, and `before` or `after` as an object to override
  anything for that side. `css` adds styles to the page, to show an option
  that isn't built. `mock` answers an API path with sample data.
- Only reads reach the API unless a shot says `"write": true`. Tasks, levels
  and the account menu need it: they load through a write.

For something that moves, put an animated `shots/<id>-after-<d|m>.webp` there
yourself: it's used in place of the picture.

**Look at every picture, full size.** The change shows in two seconds, both
sides have the same person and data, nothing is empty, loading or cut off. If
the after looks wrong, fix the app, not the picture.

## 4. Write `R/phase-<n>/phase.json`

```json
{
  "n": 1, "date": "24 December 2026", "title": "What’s new in v1.2.1",
  "intro": "One sentence on what this phase holds.",
  "items": [{
    "id": "tasks", "tab": "Tasks", "title": "Tasks you can finish", "ticket": "PR-184",
    "said": "Their words, trimmed, never reworded.",
    "line": "What’s different now, in one or two plain sentences.",
    "points": ["Only what the pictures can’t show."],
    "table": { "head": ["Before", "Now"], "rows": [["Rate 3 games", "Rate a game"]] },
    "questions": [{ "q": "Keep the XP the same?", "why": "What it changes.", "pick": "Keep it" }],
    "shots": [{ "id": "tasks", "label": "On a laptop", "size": "d" }],
    "status": "done"
  }],
  "words": ["Only a line that matters and no picture shows."],
  "questions": [{ "q": "Only one that belongs to no section.", "pick": "What you’d do" }],
  "todo": ["Something Callum has to go and do after the review."],
  "untested": ["What you couldn’t check, and why."]
}
```

- One section for each thing asked, the ones with most to look at first. What
  they passed in an earlier phase isn't shown again.
- `"sides": ["Option A", "Option B"]` on a shot names its two pictures, for a
  choice rather than a before and after; one name, for a single picture. An
  item holding only options has the status `idea`.
- `status`: `done`, `part`, `idea` or `not done`; anything but `done` says in `line`
  what's missing. Never leave out something you couldn't check.
- `"many": true` on an item puts its pairs two to a row, for a long run of
  similar pictures such as emails. A press opens any picture full size.
- Few words. If a picture says it, don't. No file names, commits or test
  counts, no em dashes, British English.
- `words` is left out by default. Use it only for something important that no
  picture shows, such as a legal promise or an email's subject.
- Every section is numbered (`1.1`, `1.2`…), wording and questions too, as
  that is how Callum refers to them.
- **A question goes in the section it's about**, in the item's `questions`,
  where the page shows it in gold above the pictures. Callum answers as they
  go, so one saved for the end has been answered by then. The `questions` and
  `todo` at the end are for what fits no section, and what Callum has to go
  and do. Never ask the same thing twice.
- Each question is answerable in a few words, and `pick` is what you built or
  would do. Don't ask what you can decide.

## 5. Build and share

```bash
node S/build.mjs R          # every phase, into R/page/
node S/check.mjs R          # both sizes: overflow, missing pictures, errors
```

Look at the page yourself, then publish `R/page/` with `publish_files`
(`index.html` and all of `img/`, a file of pictures for each section, as an
artifact holds 512 files at most and an upload 64 MB). **One artifact per review**: its slug is in
`R/review.json`, so the link Callum has open is the one that changes. The
first time, publish and save the slug. It's private to them.

Tell Callum the link, what isn't done or tested, and how many questions wait.
Don't repeat the page.

## 6. The next phase

Callum answers in chat, by number, often in one long dictated message. Read
all of it and write down every point before starting: a remark halfway through
one section can be about another. That list is the next phase. A direct
question ("is that legal?", "what's this page for?") is answered in chat too.

- Happy sections are finished: move the ticket to Ready.
- Anything they raised goes in phase `n + 1`, built the same way, with its own
  before pictures (how it looked at the end of the last phase).
- An earlier phase is never rewritten. It's what they looked at.
- The page picks the phase with arrows and a dropdown (`#phase-3` links to
  one), so it stays the same size however many there are. Keep it that way.
- Something new, or too big for this version, becomes a Linear ticket.
- Taste that will come up again goes in memory.

When every section of the newest phase is happy, say so, and stop. Going live
is a separate yes.
