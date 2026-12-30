-- Whether a game's wide picture is dark or pale. Home stands its words on
-- the picture, and in the light theme they are white on dark art and dark
-- on pale. Worked out once from a small copy, the first time someone who's
-- playing the game opens Home, and kept with the picture it was read from,
-- so a new picture is read again.
set search_path = pg_catalog, public;

alter table public.games
    add column if not exists art_tone text
        constraint games_art_tone_check check (art_tone in ('dark', 'light')),
    add column if not exists art_tone_url text;

-- Reading a picture's tone doesn't change the game: updated_at is what the
-- sitemap tells search engines, so it stays where it was.
drop trigger if exists games_set_updated_at on public.games;
create trigger games_set_updated_at
    before update on public.games
    for each row
    when (new.art_tone_url is not distinct from old.art_tone_url
          and new.art_tone is not distinct from old.art_tone)
    execute function public.games_set_updated_at();
