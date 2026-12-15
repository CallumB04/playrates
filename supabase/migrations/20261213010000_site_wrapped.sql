-- The whole site's year, for the Wrapped email: one broadcast to everyone,
-- so it can only show what's true for everyone. Games played or playing,
-- on the date rule user_wrapped uses. Adult games are left out of all of
-- it, since the email reaches members who haven't chosen them.

set search_path = pg_catalog, public;

create or replace function public.site_wrapped(p_year int)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with logs as (
        select
            l.user_id,
            l.game_id,
            l.played_status,
            l.hours_played,
            coalesce(l.finish_date, l.start_date, (l.created_at at time zone 'UTC')::date) as played_on
        from public.game_logs l
        join public.games g on g.id = l.game_id
        where l.status in ('played', 'playing')
          and not g.has_sexual_content
          and extract(year from coalesce(
                  l.finish_date, l.start_date, (l.created_at at time zone 'UTC')::date
              ))::int = p_year
    ),
    months as (
        -- Filtered: a month with no logs joins one row of nulls, and a row
        -- of nulls still counts as one distinct pair.
        select m.month,
               count(distinct (logs.user_id, logs.game_id))
                   filter (where logs.user_id is not null)::int as games
        from generate_series(1, 12) as m(month)
        left join logs on extract(month from logs.played_on)::int = m.month
        group by m.month
    )
    select jsonb_build_object(
        'members', (select count(distinct user_id) from logs),
        'gamesPlayed', (select count(distinct (user_id, game_id)) from logs),
        'gamesFinished', (
            select count(distinct (user_id, game_id)) from logs
            where played_status in ('finished', 'mastered')
        ),
        'hoursPlayed', (select coalesce(round(sum(hours_played)), 0) from logs),
        'months', (select jsonb_agg(games order by month) from months),
        'topGame', (
            select jsonb_build_object(
                'id', g.id, 'title', g.title,
                'cover_url', g.cover_url, 'box_art_url', g.box_art_url,
                'members', t.members
            )
            from (
                select game_id, count(distinct user_id)::int as members
                from logs
                group by game_id
            ) t
            join public.games g on g.id = t.game_id
            order by t.members desc, g.title
            limit 1
        )
    );
$$;

revoke execute on function public.site_wrapped(int) from anon, authenticated, public;
