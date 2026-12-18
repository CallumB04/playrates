-- How much of a release date is known. IGDB keeps "2027" as 31 Dec 2027
-- and "Q1 2027" as 31 Mar, so without this the site showed a made-up day
-- and wished-for games "came out" on 31 December. Null is a date from
-- before this was kept, read as a day, as it always was.
set search_path = pg_catalog, public;

alter table public.games
    add column release_precision text
    check (release_precision in ('day', 'month', 'quarter', 'year'));

comment on column public.games.release_precision is
    'How much of release_date is known: day, month, quarter or year. Null is unknown, read as a day.';

-- Only a release known to the day: "sometime in 2027" never came out
-- on its 31 December.
create or replace function public.wishlist_releases_on(p_day date)
returns table (
    user_id uuid, game_id bigint, title text, slug text, cover_url text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select l.user_id, g.id, g.title, g.slug::text,
           coalesce(g.box_art_url, g.cover_url)
    from public.game_logs l
    join public.games g on g.id = l.game_id
    where l.status = 'wishlist'
      and g.release_date = p_day
      and coalesce(g.release_precision, 'day') = 'day'
    order by l.user_id, g.title;
$$;

revoke execute on function public.wishlist_releases_on(date)
    from anon, authenticated, public;
