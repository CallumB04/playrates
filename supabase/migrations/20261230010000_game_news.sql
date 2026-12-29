-- A game out today that someone has been waiting for: one on their wishlist,
-- or the next in a series they've finished a game of. In the bell, once each.

set search_path = pg_catalog, public;

-- Anything wishlisted counts, as they asked to hear of it. A series is our
-- guess, so it's the best known one of the day, never beside a wishlisted
-- game, and not twice in a week. Only dates known to the day, and never an
-- adult game: this can reach a lock screen.
create or replace function public.game_news_on(p_day date)
returns table (
    user_id uuid, about text, game_id bigint, title text, cover_url text,
    finished text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with out_today as (
        select g.id, g.title, coalesce(g.box_art_url, g.cover_url) as cover,
               g.series_id, g.igdb_rating_count
        from public.games g
        where g.release_date = p_day
          and coalesce(g.release_precision, 'day') = 'day'
          and not g.has_sexual_content
    ),
    wished as (
        select distinct l.user_id, o.id, o.title, o.cover
        from out_today o
        join public.game_logs l on l.game_id = o.id and l.status = 'wishlist'
        where not exists (
            select 1 from public.game_logs other
            where other.user_id = l.user_id and other.game_id = o.id
              and other.status in ('playing', 'played'))
    ),
    series as (
        select distinct on (l.user_id) l.user_id, o.id, o.title, o.cover,
               before.title as finished
        from out_today o
        join public.games before on before.series_id = o.series_id and before.id <> o.id
        join public.game_logs l on l.game_id = before.id
            and l.played_status in ('finished', 'mastered')
        where not before.has_sexual_content
          and not exists (select 1 from public.game_logs other
                          where other.user_id = l.user_id and other.game_id = o.id)
          and not exists (select 1 from wished w where w.user_id = l.user_id)
          and not exists (select 1 from public.notifications n
                          where n.user_id = l.user_id and n.kind = 'game_out'
                            and n.data ->> 'about' = 'series'
                            and n.data ->> 'gameId' <> o.id::text
                            and n.created_at > p_day - interval '6 days')
        order by l.user_id, o.igdb_rating_count desc nulls last, o.id,
                 before.release_date desc nulls last, before.id
    )
    select w.user_id, 'wishlist', w.id, w.title, w.cover, null::text from wished w
    union all
    select s.user_id, 'series', s.id, s.title, s.cover, s.finished from series s;
$$;
revoke execute on function public.game_news_on(date)
    from anon, authenticated, public;
