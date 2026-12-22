-- A member with no game dated in the year had no Wrapped at all, and most
-- never fill the dates in. They now get one from the games they logged in
-- the year instead. One dated game is enough to keep to dates alone, so the
-- two are never mixed. The site's own figures stay by dates, and gain the
-- number of members there are. The answers otherwise keep their shape.

set search_path = pg_catalog, public;

-- The day an undated log was made, where that's in the year. A log dated in
-- another year isn't this one's however lately it was added, and a wishlist
-- or a backlog was never played.
create or replace function public.wrapped_logged_on(
    p_status text,
    p_start date,
    p_finish date,
    p_created timestamptz,
    p_year int
)
returns date
language sql
immutable
set search_path = pg_catalog, public
as $$
    select case
        when p_status in ('played', 'playing')
             and p_start is null and p_finish is null
             and extract(year from p_created at time zone 'UTC')::int = p_year
        then (p_created at time zone 'UTC')::date
    end;
$$;

revoke execute on function public.wrapped_logged_on(text, date, date, timestamptz, int)
    from anon, authenticated, public;

-- Whether a member's year goes by when games were logged: only when none
-- they'd be shown is dated in it.
create or replace function public.wrapped_by_logged(
    p_user uuid,
    p_year int,
    p_include_sexual boolean
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select not exists (
        select 1
        from public.game_logs l
        join public.games g on g.id = l.game_id
        where l.user_id = p_user
          and (p_include_sexual or not g.has_sexual_content)
          and public.wrapped_played_on(l.start_date, l.finish_date, p_year) is not null
    );
$$;

revoke execute on function public.wrapped_by_logged(uuid, int, boolean)
    from anon, authenticated, public;

create or replace function public.user_wrapped(
    p_user uuid,
    p_year int,
    p_include_sexual boolean
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with by_logged as (
        select public.wrapped_by_logged(p_user, p_year, p_include_sexual) as yes
    ),
    logs as (
        select
            l.game_id,
            l.played_status,
            l.rating,
            l.hours_played,
            l.start_date,
            l.finish_date,
            l.system_slug,
            d.day as played_on,
            g.title,
            g.cover_url,
            g.box_art_url
        from public.game_logs l
        join public.games g on g.id = l.game_id
        cross join by_logged b
        cross join lateral (
            select case when b.yes
                then public.wrapped_logged_on(l.status, l.start_date, l.finish_date, l.created_at, p_year)
                else public.wrapped_played_on(l.start_date, l.finish_date, p_year)
            end as day
        ) d
        where l.user_id = p_user
          and (p_include_sexual or not g.has_sexual_content)
          and d.day is not null
    ),
    per_game as (
        select
            game_id,
            min(title) as title,
            min(cover_url) as cover_url,
            min(box_art_url) as box_art_url,
            avg(rating) as rating,
            sum(hours_played) as hours,
            -- Begun this year but finished in another isn't this year's finish.
            bool_or(played_status in ('finished', 'mastered')
                    and (finish_date is null
                         or extract(year from finish_date)::int = p_year)) as finished
        from logs
        group by game_id
    ),
    months as (
        select m.month, count(distinct logs.game_id)::int as games
        from generate_series(1, 12) as m(month)
        left join logs on extract(month from logs.played_on)::int = m.month
        group by m.month
    ),
    -- Games started in the year itself, by the start date their logs give:
    -- a game begun the December before and finished in January isn't one.
    starts as (
        select game_id, title, cover_url, box_art_url, start_date
        from logs
        where start_date is not null
          and extract(year from start_date)::int = p_year
    ),
    finishes as (
        select game_id, title, cover_url, box_art_url, start_date, finish_date
        from logs
        where played_status in ('finished', 'mastered')
          and extract(year from finish_date)::int = p_year
    ),
    -- Everyone's hours in the year, by dates alone and with the same adult
    -- filter: an undated log's hours may be a lifetime's, so they're neither
    -- compared nor compared against. Not indexable by year; one pass over
    -- game_logs, grouped.
    everyone as (
        select l.user_id, sum(l.hours_played) as hours
        from public.game_logs l
        join public.games g on g.id = l.game_id
        where (p_include_sexual or not g.has_sexual_content)
          and public.wrapped_played_on(l.start_date, l.finish_date, p_year) is not null
        group by l.user_id
        having sum(l.hours_played) > 0
    ),
    mine as (
        select coalesce(sum(hours), 0) as hours from per_game
    )
    select jsonb_build_object(
        'gamesLogged', (select count(*) from per_game),
        'gamesFinished', (select count(*) from per_game where finished),
        'hoursPlayed', (select round(hours, 1) from mine),
        'months', (select jsonb_agg(games order by month) from months),
        -- A tie goes to the earlier month: the one the year got going in.
        'busiestMonth', (
            select month from months
            where games > 0
            order by games desc, month
            limit 1
        ),
        'topRated', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', game_id, 'title', title, 'cover_url', cover_url,
                'box_art_url', box_art_url, 'rating', round(rating, 2)
            ) order by rating desc, hours desc nulls last, title)
            from (
                select * from per_game
                where rating is not null
                order by rating desc, hours desc nulls last, title
                limit 5
            ) top
        ), '[]'::jsonb),
        -- The system the member played on, as their log says; a tie goes to
        -- the one the site lists first.
        'topPlatform', (
            select jsonb_build_object(
                'slug', s.slug, 'name', s.display_name, 'games', t.games
            )
            from (
                select system_slug, count(distinct game_id)::int as games
                from logs
                where system_slug is not null
                group by system_slug
            ) t
            join public.platform_systems s on s.slug = t.system_slug
            order by t.games desc, s.sort_order, s.display_name
            limit 1
        ),
        'topGenre', (
            select jsonb_build_object('slug', n.slug, 'name', n.name, 'games', t.games)
            from (
                select gg.genre_slug, count(*)::int as games
                from per_game p
                join public.game_genres gg on gg.game_id = p.game_id
                group by gg.genre_slug
            ) t
            join public.genres n on n.slug = t.genre_slug
            order by t.games desc, n.name
            limit 1
        ),
        'longest', (
            select jsonb_build_object(
                'id', game_id, 'title', title, 'cover_url', cover_url,
                'box_art_url', box_art_url, 'hours', hours
            )
            from per_game
            where hours > 0
            order by hours desc, title
            limit 1
        ),
        'firstFinished', (
            select jsonb_build_object(
                'id', game_id, 'title', title, 'cover_url', cover_url,
                'box_art_url', box_art_url, 'started_on', start_date,
                'finished_on', finish_date
            )
            from finishes
            order by finish_date, title
            limit 1
        ),
        'lastFinished', (
            select jsonb_build_object(
                'id', game_id, 'title', title, 'cover_url', cover_url,
                'box_art_url', box_art_url, 'started_on', start_date,
                'finished_on', finish_date
            )
            from finishes
            order by finish_date desc, title
            limit 1
        ),
        'firstStarted', (
            select jsonb_build_object(
                'id', game_id, 'title', title, 'cover_url', cover_url,
                'box_art_url', box_art_url, 'started_on', start_date
            )
            from starts
            order by start_date, title
            limit 1
        ),
        'lastStarted', (
            select jsonb_build_object(
                'id', game_id, 'title', title, 'cover_url', cover_url,
                'box_art_url', box_art_url, 'started_on', start_date
            )
            from starts
            order by start_date desc, title
            limit 1
        ),
        -- Rounded down, so it never claims more than it beat.
        'hoursBeat', (
            select case when mine.hours > 0 and not (select yes from by_logged) then
                (select floor(100.0 * count(*) filter (where e.hours < mine.hours)
                              / count(*))::int
                 from everyone e)
            end
            from mine
        ),
        -- How many members that share is out of; the API says nothing
        -- below a threshold.
        'hoursCompared', (select count(*) from everyone),
        -- Every game of the year, most hours first, with what a slide needs
        -- to pick its own: the genre's games, the console's, the month's.
        -- Capped: a story shows a handful, and a wall of covers a few dozen.
        'played', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', p.game_id, 'title', p.title, 'cover_url', p.cover_url,
                'box_art_url', p.box_art_url, 'hours', p.hours,
                'rating', round(p.rating, 2), 'finished', p.finished,
                'months', (
                    select coalesce(jsonb_agg(distinct extract(month from l.played_on)::int), '[]'::jsonb)
                    from logs l where l.game_id = p.game_id
                ),
                'systems', (
                    select coalesce(jsonb_agg(distinct l.system_slug)
                                    filter (where l.system_slug is not null), '[]'::jsonb)
                    from logs l where l.game_id = p.game_id
                ),
                'genres', (
                    select coalesce(jsonb_agg(gg.genre_slug order by gg.genre_slug), '[]'::jsonb)
                    from public.game_genres gg where gg.game_id = p.game_id
                )
            ) order by p.hours desc nulls last, p.rating desc nulls last, p.title)
            from (
                select * from per_game
                order by hours desc nulls last, rating desc nulls last, title
                limit 200
            ) p
        ), '[]'::jsonb)
    );
$$;

revoke execute on function public.user_wrapped(uuid, int, boolean)
    from anon, authenticated, public;

create or replace function public.wrapped_ready_members(
    p_year int,
    p_since timestamptz,
    p_min_games int
)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select p.id
    from public.profiles p
    cross join lateral (
        select public.wrapped_by_logged(p.id, p_year, p.show_sexual_content) as yes
    ) b
    where p.last_seen_at >= p_since
      and (
          select count(distinct l.game_id)
          from public.game_logs l
          join public.games g on g.id = l.game_id
          where l.user_id = p.id
            and (p.show_sexual_content or not g.has_sexual_content)
            and case when b.yes
                then public.wrapped_logged_on(l.status, l.start_date, l.finish_date, l.created_at, p_year)
                else public.wrapped_played_on(l.start_date, l.finish_date, p_year)
            end is not null
      ) >= p_min_games
    order by p.id;
$$;

revoke execute on function public.wrapped_ready_members(int, timestamptz, int)
    from anon, authenticated, public;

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
            l.finish_date,
            public.wrapped_played_on(l.start_date, l.finish_date, p_year) as played_on
        from public.game_logs l
        join public.games g on g.id = l.game_id
        where l.status in ('played', 'playing')
          and not g.has_sexual_content
          and public.wrapped_played_on(l.start_date, l.finish_date, p_year) is not null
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
        'totalMembers', (select count(*) from public.profiles),
        'gamesPlayed', (select count(distinct (user_id, game_id)) from logs),
        'gamesFinished', (
            select count(distinct (user_id, game_id)) from logs
            where played_status in ('finished', 'mastered')
              and (finish_date is null
                   or extract(year from finish_date)::int = p_year)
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
