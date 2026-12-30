---
name: ui-proposals
description: The first step of every PlayRates UI build. Propose or report visual changes as one numbered before-and-after document with real screenshots and clips at desktop and phone size, that Callum answers by number, then build from the agreed pictures. Use before building any new screen or redesign, and when asked for UI or UX proposals, mock-ups, a redesign of a page, an audit of how something looks, or a document showing what changed on the site.
---

# UI proposals

Callum called the first of these (December 2026) "the best document that
we've built so far for building PlayRates". It works because he can judge
pictures of his real pages, and answer "1 yes, 9 no, 6 without the dot".

**Every UI change starts here** (Callum, 28 December 2026): new screens and
redesigns alike are drawn first, with befores and afters, agreed by number, and
only then built from the drawing. A bug fix that puts something back how it was
meant to look doesn't need one.

There are two kinds, and the same document moves from one to the other:

- **Proposals.** What the site looks like now, beside what it could. The
  changes are mock-ups: **nothing in the repo changes** until he says yes to
  its number.
- **The result.** Once built, the same artifact again, with what he picked
  shown as real pictures of the site and everything he turned down removed.

## 1. Look before proposing

- Walk the pages at desktop and 375px. For each, ask what it's for and what
  gets in the way of that. A page that's fine gets no section.
- Keep to how things look and read. How they work stays, unless he asks.
- Look at how good sites solve the same problem, and say which.
- The house rules hold in a mock-up too: `frontend/CLAUDE.md`, no pills, no
  filler labels or counts, nothing for its own sake, covers whole at 3:4.
  Nothing should look AI-made.

## 2. Mock it in the real app

Work in a copy, never this checkout: a git worktree in the scratchpad, with
its own Vite on another port, against the local stack (`playrates-local-keep`
in `.claude/launch.json`). Real components and seeded data make a mock-up
honest; a drawing hides what breaks.

- Use long names, empty states, twenty of something. Those are his first
  questions.
- Show every state that matters (an event that's on, coming and over), with
  a `HOOK` that answers with sample data.
- Offer a second version only where you'd really consider it, and say which
  you'd pick.
- Look at every picture, full size, before it goes in: cropped covers, gaps,
  and cards of different heights are what he notices first.

## 3. Take the pictures

For screens that don't exist yet, or with no local stack running, `capture.mjs`
needs no Docker: it serves the worktree itself, as a made-up new member, with
real games from the live catalogue.

```bash
git worktree add --detach <scratchpad>/wt
for d in node_modules frontend/node_modules shared/dist; do ln -s "$PWD/$d" <scratchpad>/wt/$d; done
systemd-run --user --scope -p MemoryMax=3G node .claude/skills/ui-proposals/capture.mjs <scratchpad>/wt <folder> [names…]
```

- Put the screens in the worktree's `frontend/src/mock/` and send `/mock/…` to
  them in `main.tsx`. Build them from the site's own components.
- `<folder>/jobs.mjs` lists what to take; the top of `capture.mjs` has its shape.
- **Clips:** give a job `film: 3.8` (seconds) and draw the movement with CSS
  animations. Put them in a section with `clips: { alt: "The cards rise", names:
  ["arrive-d", "arrive-m"] }`. Callum likes to see how things move.
- Name the pictures you want, so a run stays under a minute.
- Try words over art on the palest and darkest pictures, in both themes.

For pages as they are, against the local stack:

```bash
node .claude/skills/ui-proposals/snap.mjs <folder> before lists=/user/callum/lists
BASE=http://localhost:5174 node .claude/skills/ui-proposals/snap.mjs <folder> after lists=/user/callum/lists
```

Keep `<folder>` in the scratchpad. **Keep the "before" pictures**: once it's
built there's no other way to get them.

## 4. Write it

`<folder>/doc.mjs`:

```js
export default {
  title: "PlayRates UI proposals",
  search: "One sentence for finding it later.",
  labels: ["Now", "Proposed"], // ["Before", "After"] once built
  lead: ["What this is.", "How to answer."],
  hero: "notes-after-d",
  note: "What the pictures are, and what in them is sample data.",
  sections: [
    {
      id: "lists",
      title: "Lists",
      verdict: "Recommended.",
      why: "What's wrong now, in a sentence or two.",
      what: ["What changes, one line each."],
      note: "What it costs, what goes, and any new wording.",
      pictures: [
        { pair: "lists" }, // lists-before-d, -after-d, -before-m, -after-m
        { pair: "shop", as: "footer", d: { from: -340 }, m: { from: -670 } },
        { title: "Every state", set: [{ name: "live-after-d", caption: "On now" }] },
      ],
    },
    { id: "decisions", title: "Decisions for you", html: "<dl>…</dl>" },
  ],
};
```

```bash
node .claude/skills/ui-proposals/build.mjs <folder>
node .claude/skills/ui-proposals/check.mjs <folder>
```

What to say:

- **Every section has a number**, and so does each decision (17.1, 17.2), so
  he can answer without describing it. Best first.
- **A verdict on each**, in his terms: "Do this first", "The one I'm least
  sure of". He wants an opinion.
- **The cost, always**: what goes, what gets longer, what it needs from the
  server.
- Plain words and short sentences. He isn't reading code: no file names, no
  jargon, no em dashes.
- At the end: **wording to approve** (every new line of copy), **decisions
  for you** (each with what you'd do), and what you drew and threw away.

## 5. Send it

Publish `<folder>/doc/` as an artifact with `publish_files`, and give him the
link. It's private to him. For the next version, republish to the **same
artifact** (its link is in the `ui-proposals-document` memory); a second one
splits his notes.

## 6. Keep it in Linear

Once he's happy, or when he asks, so another session can build it:

- Each ticket gets its own picture, what was decided and what's still open.
  `PrepareFileUpload`, send the file, then put the address in the description.
  One sheet per ticket, desktop beside phone, reads better than ten pictures.
- Copy the mock-up sources out of the scratchpad, which gets cleared, and say
  in the ticket where they are.
- The session that builds it compares each finished screen with its picture.

## 7. When he answers

- Build only what he said yes to, with every change he asked for. "Happy for
  you to try something else" is a yes to propose it, not to ship it.
- Update the same document: real pictures under Before and After, his
  changes made, the sections he turned down gone.
- Save what he decided and why to memory when it says something about his
  taste. It's worth more than the page it was about.
