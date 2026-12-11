# Persona testing

A launch rehearsal: simulated newcomers of every kind sign up on a cleared
local copy, use the site together for two visits, and report back. One more
agent merges the reports, checks each finding against the code and proposes
changes. First run: 11 December 2026, 18 personas, about 4.3 million tokens
and three hours. Its brief is the "PlayRates Persona Test" artifact, and its
accepted lessons are in the CLAUDE.md files.

Run it before a big release, or after a large change to sign-up,
onboarding or the community.

## Keep it local

Nothing may reach live services or real people.

1. Start the stack with every outside key blanked. `dev:local` already
   blanks IGDB, Resend and the cron secret; the backend's dotenv never
   overrides a variable that's set, so blank the rest in the shell:

   ```bash
   RAWG_API_KEY= STEAM_API_KEY= VAPID_PUBLIC_KEY= VAPID_PRIVATE_KEY= UPSTASH_REDIS_REST_URL= UPSTASH_REDIS_REST_TOKEN= npm run dev:local
   ```

2. Clear the members but keep the catalogue, the events, the announcements
   and the staff patch notes (the staff account is `…0003`):

   ```sql
   begin;
   delete from community_messages where author_id is distinct from '00000000-0000-4000-a000-000000000003';
   delete from community_threads where author_id is distinct from '00000000-0000-4000-a000-000000000003';
   delete from content_reports;
   delete from auth.users where id <> '00000000-0000-4000-a000-000000000003';
   commit;
   ```

   Run it on `127.0.0.1:55322` after every start, since `dev:local` reseeds.
   Empty Mailpit too: `curl -X DELETE http://127.0.0.1:55324/api/v1/messages`.

3. Afterwards, `npm run db:reset:local` brings the usual seeded world back.

## The browser helper

The agents drive a real browser one step at a time, like a person, rather
than writing scripts. The helper lives outside the repo, in
`~/.cache/playrates-persona/`:

- `browserd.mjs`: one Chromium with a context per persona, sized to the
  persona (phone, 200% zoom, forced colours, reduced motion, a slow
  network). It refuses any address but the app, the API, Supabase and
  Mailpit, aborts every request that would leave the machine, and logs
  console errors and failed requests per persona. Run it from the repo root
  so `playwright` resolves.
- `browse <persona> <command>`: the client (`open`, `goto`, `look` for the
  accessibility tree, `shot`, `click`, `fill`, `tab` with focus reporting,
  `wait`, `close` and so on). `browse inbox <email>` reads that address's
  mail from Mailpit, for the confirmation link.

Screenshots and logs land in `~/.cache/playrates-persona/run/<persona>/`.

## The run

A Workflow script runs one agent per persona, then one to merge. What made
it work:

- **Tell them only what the site is.** Each agent gets its persona card,
  "a website for tracking the video games you play", its email address,
  the helper, and that other newcomers are joining at the same time. Nothing
  about the code or known issues. A screen reader persona uses `look` only.
- **Two visits** with a ten-minute gap, so friend requests and replies have
  time to arrive and the second visit can answer them.
- **Waves of six.** Eighteen browsers at once ran a 15 GB machine out of
  memory and took the session down. Stagger starts by about 20 seconds.
- **A schema'd report**: actions in order, liked, disliked, bugs with
  steps and screenshots, confusions, barriers, ideas, a score and "would you
  come back?".
- **The merging agent** de-duplicates, counts who hit what, ranks by
  severity and reach, finds each finding in the code (`file:line`), marks it
  confirmed, plausible, not reproduced or local only, and cites sources
  (WCAG, the APG, NN/g, the ICO code) for what it proposes.

The 2026 cast: a senior web developer, a UI designer, a blind screen reader
user, a 9-year-old on a phone, a 71-year-old at 200% zoom, a colour-blind
Xbox player, a casual console player, a PC completionist, a competitive
player, a retro collector, an indie reviewer, a gamer back after ten years,
a parent vetting the site for a teenager, a privacy-minded tester, a
non-native speaker, a keyboard-only user, a content creator and an
impatient skimmer on a slow phone.

## Reading the results

- Everyone shares one IP, so IP-keyed rate limits fire far more than in
  real use. Treat a 429 as a sign of bursty client code, not of real
  traffic.
- Google and Discord sign-in aren't set up locally, and email comes from the
  local sender. Neither is a finding.
- A report isn't proof: check the top findings in the code or the running
  app before they reach the brief.
- The brief puts each finding on a card with a real screenshot as "before"
  and a mockup as "after", and a saved Do it, Later or No. The accepted ones
  become rules in the CLAUDE.md files; the fixes themselves are separate
  work.
