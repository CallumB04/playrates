-- Up to four nudges in someone's first two weeks, in the bell and nowhere
-- else, about what they came to do and haven't. This says who has room for
-- one today and what they've done; which to say is the API's to choose.

set search_path = pg_catalog, public;

-- They fall on days 1, 3, 7 and 14, one each. A missed run is made up for
-- the next: there are three days to do it in, or two for the first. Never on
-- a day we've already nudged them about something else.
create or replace function public.first_steps_members(
    p_now timestamptz default now(), p_limit int default 500
)
returns table (
    user_id uuid, aim text, told text[],
    games int, playing int, backlog int, wishlist int, favourites int,
    rate_id bigint, rate_title text, rate_cover text,
    wish_id bigint, wish_title text, wish_cover text, wish_date date
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with due as (
        select p.id, p.created_at,
               p.created_at + case
                   when p.created_at > p_now - interval '3 days' then interval '1 day'
                   when p.created_at > p_now - interval '6 days' then interval '3 days'
                   when p.created_at > p_now - interval '10 days' then interval '7 days'
                   else interval '14 days'
               end as since
        from public.profiles p
        -- The welcome stands before the bell until it's done.
        where p.onboarded_at is not null
          and p.username_chosen_at is not null
          and (p.created_at > p_now - interval '3 days'
                   and p.created_at <= p_now - interval '1 day'
               or p.created_at > p_now - interval '6 days'
                   and p.created_at <= p_now - interval '3 days'
               or p.created_at > p_now - interval '10 days'
                   and p.created_at <= p_now - interval '7 days'
               or p.created_at > p_now - interval '17 days'
                   and p.created_at <= p_now - interval '14 days')
    )
    select d.id, o.aim,
           array(select n.data ->> 'about' from public.notifications n
                 where n.user_id = d.id and n.kind = 'first_steps'
                   and n.data ->> 'about' is not null),
           c.games, c.playing, c.backlog, c.wishlist,
           (select count(*)::int from public.favourite_games f where f.user_id = d.id),
           r.id, r.title, r.cover,
           w.id, w.title, w.cover, w.release_date
    from due d
    left join public.onboardings o on o.user_id = d.id
    cross join lateral (
        select count(distinct l.game_id)::int as games,
               count(distinct l.game_id) filter (where l.status = 'playing')::int as playing,
               count(distinct l.game_id) filter (where l.status = 'backlog')::int as backlog,
               count(distinct l.game_id) filter (where l.status = 'wishlist')::int as wishlist
        from public.game_logs l
        where l.user_id = d.id
    ) c
    -- The last game they said they'd played and gave no rating.
    left join lateral (
        select g.id, g.title, coalesce(g.box_art_url, g.cover_url) as cover
        from public.game_logs l
        join public.games g on g.id = l.game_id
        where l.user_id = d.id and l.status = 'played'
          and not g.has_sexual_content
          and not exists (select 1 from public.game_logs other
                          where other.user_id = d.id and other.game_id = g.id
                            and other.rating is not null)
        order by l.created_at desc, l.id desc
        limit 1
    ) r on true
    -- One they've wishlisted: about to come out, or already out. A date that
    -- isn't known to the day isn't one to tell anybody.
    left join lateral (
        select g.id, g.title, coalesce(g.box_art_url, g.cover_url) as cover, g.release_date
        from public.game_logs l
        join public.games g on g.id = l.game_id
        left join public.wishlist_ranks k on k.user_id = l.user_id and k.game_id = l.game_id
        where l.user_id = d.id and l.status = 'wishlist'
          and not g.has_sexual_content
          and (g.release_date <= p_now::date
               or g.release_date <= p_now::date + 60
                  and coalesce(g.release_precision, 'day') = 'day')
          and not exists (select 1 from public.game_logs other
                          where other.user_id = d.id and other.game_id = g.id
                            and other.status in ('playing', 'played'))
        order by g.release_date > p_now::date desc, k.position nulls last, l.created_at, l.id
        limit 1
    ) w on true
    where not exists (
        select 1 from public.notifications n
        where n.user_id = d.id
          and (n.kind = 'first_steps' and n.created_at >= d.since
               or n.kind in ('first_steps', 'loved_too', 'feedback_ask',
                             'gaming_25_nudge', 'streak_at_risk', 'tasks_ending')
                  and n.created_at > p_now - interval '20 hours')
    )
    order by d.created_at, d.id
    limit p_limit;
$$;

revoke execute on function public.first_steps_members(timestamptz, int)
    from anon, authenticated, public;
