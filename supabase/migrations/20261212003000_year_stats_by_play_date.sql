-- "Your 2026" counted a log by updated_at, which moves on every edit: a
-- game finished in 2019 and touched this year brought its 229.5 hours into
-- 2026. A year now counts a log by when it was finished, else started, else
-- created. Same signature and columns, so deployed code reads it unchanged.

set search_path = pg_catalog, public;

create or replace function public.user_log_stats(p_user_id uuid, p_year int default null)
returns table (
    log_count int,
    game_count int,
    played int,
    playing int,
    backlog int,
    wishlist int,
    hours_played numeric,
    average_rating numeric,
    rated_games int
)
language sql
stable
set search_path = pg_catalog, public
as $$
    with logs as (
        select *
        from public.game_logs
        where user_id = p_user_id
          and (p_year is null
               or extract(year from coalesce(
                      finish_date, start_date, (created_at at time zone 'UTC')::date
                  ))::int = p_year)
    ),
    games as (
        select
            game_id,
            bool_or(status = 'played') as played,
            bool_or(status = 'playing') as playing,
            bool_or(status = 'backlog') as backlog,
            bool_or(status = 'wishlist') as wishlist,
            avg(rating) as rating
        from logs
        group by game_id
    )
    select
        (select count(*)::int from logs),
        count(*)::int,
        count(*) filter (where played)::int,
        count(*) filter (where playing)::int,
        count(*) filter (where backlog)::int,
        count(*) filter (where wishlist)::int,
        (select sum(hours_played) from logs),
        avg(rating),
        count(rating)::int
    from games;
$$;

revoke execute on function public.user_log_stats(uuid, int)
    from anon, authenticated, public;
