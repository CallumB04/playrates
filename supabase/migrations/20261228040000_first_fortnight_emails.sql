-- Up to four emails in someone's first two weeks, about what they came to do
-- and haven't. The law counts them as marketing, so they go only to members
-- who ticked for them: sign-up has an unticked box, and this reads it.
-- Everyone who joined before it existed has them off.

set search_path = pg_catalog, public;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
    desired text := case
        when new.raw_app_meta_data ->> 'provider' = 'email'
            then nullif(btrim(new.raw_user_meta_data ->> 'username'), '')
    end;
    fallback text := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
    chosen boolean := desired is not null;
    candidate text;
    wants_news boolean := coalesce(new.raw_user_meta_data ->> 'news', '') = 'true';
    wants_tips boolean := coalesce(new.raw_user_meta_data ->> 'tips', '') = 'true';
begin
    candidate := coalesce(desired, fallback);

    if candidate !~ '^[A-Za-z0-9_]{3,24}$'
        or exists (
            select 1 from public.profiles p where p.username = candidate::extensions.citext
        )
    then
        candidate := fallback;
        chosen := false;
    end if;

    insert into public.profiles (id, username, username_chosen_at, email_prefs)
    values (
        new.id,
        candidate::extensions.citext,
        case when chosen then now() end,
        case when wants_news then '{}'::jsonb else '{"news": false}'::jsonb end
            || case when wants_tips then '{"tips": true}'::jsonb else '{}'::jsonb end
    );
    return new;
end;
$$;

-- Everyone due one, longest here first, and what it takes to say which. The
-- emails fall on days 1, 3, 7 and 14; each has three days to go out, or two
-- for the first, as the day's share may be used up. Never two of our emails
-- in a day, whatever the other was about.
create or replace function public.first_fortnight_members(
    p_now timestamptz default now(), p_limit int default 500
)
returns table (
    user_id uuid, email text, username text, stage text,
    aim text, finished boolean, seen_since boolean, seen_lately boolean,
    games int, rated int, unrated int, playing int, backlog int,
    wishlist_game bigint, suggested_game bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with due as (
        select p.*, u.email as address,
               case
                   when p.created_at > p_now - interval '3 days' then 'day_1'
                   when p.created_at > p_now - interval '6 days' then 'day_3'
                   when p.created_at > p_now - interval '10 days' then 'day_7'
                   else 'day_14'
               end as stage
        from public.profiles p
        join auth.users u on u.id = p.id
        where u.email is not null
          and u.email_confirmed_at is not null
          and p.email_prefs ->> 'tips' = 'true'
          and coalesce(p.email_prefs ->> 'all', 'true') <> 'false'
          and (p.created_at > p_now - interval '3 days'
                   and p.created_at <= p_now - interval '1 day'
               or p.created_at > p_now - interval '6 days'
                   and p.created_at <= p_now - interval '3 days'
               or p.created_at > p_now - interval '10 days'
                   and p.created_at <= p_now - interval '7 days'
               or p.created_at > p_now - interval '17 days'
                   and p.created_at <= p_now - interval '14 days')
    )
    select d.id, d.address::text, d.username::text, d.stage,
           o.aim, o.finished_at is not null,
           d.last_seen_at >= d.created_at + interval '1 day',
           d.last_seen_at >= p_now - interval '7 days',
           c.games, c.rated, c.unrated, c.playing, c.backlog,
           -- One that's out, which they could have played by now.
           (select l.game_id
            from public.game_logs l
            join public.games g on g.id = l.game_id
            left join public.wishlist_ranks w
                on w.user_id = l.user_id and w.game_id = l.game_id
            where l.user_id = d.id and l.status = 'wishlist'
              and g.release_date <= p_now::date
              and not g.has_sexual_content
            order by w.position nulls last, l.created_at
            limit 1),
           -- One of the games prepared for the welcome, which suit a
           -- 13-year-old, and a different one for each email.
           (select s.game_id
            from public.welcome_list(
                'wishlist',
                case when cardinality(o.genres) > 0 then o.genres
                     else array(select distinct genre from public.welcome_games
                                where list = 'wishlist') end,
                60, 0
            ) with ordinality as s (game_id, kind, n)
            where s.kind <> 'upcoming'
              and not exists (select 1 from public.game_logs l
                              where l.user_id = d.id and l.game_id = s.game_id)
            order by s.n
            offset case d.stage when 'day_7' then 1 when 'day_14' then 2 else 0 end
            limit 1)
    from due d
    left join public.onboardings o on o.user_id = d.id
    cross join lateral (
        select count(*)::int as games,
               count(*) filter (where rated)::int as rated,
               count(*) filter (where played and not rated)::int as unrated,
               count(*) filter (where playing)::int as playing,
               count(*) filter (where waiting)::int as backlog
        from (
            select bool_or(l.rating is not null) as rated,
                   bool_or(l.status in ('played', 'playing')) as played,
                   bool_or(l.status = 'playing') as playing,
                   bool_or(l.status = 'backlog') as waiting
            from public.game_logs l
            where l.user_id = d.id
            group by l.game_id
        ) g
    ) c
    where not exists (
            select 1 from public.email_log e
            where e.user_id = d.id and e.kind = 'first_fortnight' and e.ref = d.stage
        )
      and not exists (
            select 1 from public.email_messages m
            where m.user_id = d.id
              and m.sent_at > p_now - interval '20 hours'
              and m.status not in ('capped', 'failed')
        )
    order by d.created_at, d.id
    limit p_limit;
$$;

revoke execute on function public.first_fortnight_members(timestamptz, int)
    from anon, authenticated, public;
