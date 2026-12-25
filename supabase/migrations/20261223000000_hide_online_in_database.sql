-- Hiding when you're online was kept by the API alone: these views and
-- functions handed over last_seen_at whatever the member had chosen, and
-- left each reader to remember to ask. Now they say nothing for someone who
-- hides it, which the API already reads as offline. The admin's own
-- directory still has it.
--
-- shared_players also names up to five games in common rather than three,
-- for the People page: those with a cover first, then those the fewest
-- others share with the caller. By how well known they are, everyone was
-- shown with the same few games, which said nothing about any of them.

set search_path = pg_catalog, public;

create or replace view public.review_cards
with (security_invoker = true) as
select
    r.id,
    r.user_id,
    r.game_id,
    r.body,
    r.is_public,
    r.created_at,
    r.updated_at,
    l.rating,
    l.hours_played,
    l.status,
    l.played_status,
    l.platform_slug,
    p.username        as author_username,
    p.first_name      as author_first_name,
    p.avatar_url      as author_avatar_url,
    p.accent          as author_accent,
    case when not p.hide_online then p.last_seen_at end as author_last_seen_at,
    g.title           as game_title,
    g.slug            as game_slug,
    coalesce(g.box_art_url, g.cover_url) as game_cover_url,
    coalesce(v.vote_count, 0)::int as vote_count,
    g.has_sexual_content as game_has_sexual_content,
    r.contains_spoilers,
    r.log_id,
    l.system_slug,
    p.profile_visibility as author_profile_visibility,
    r.rich_body
from public.reviews r
left join public.game_logs l
    on l.id = r.log_id
left join public.profiles p
    on p.id = r.user_id
join public.games g
    on g.id = r.game_id
left join (
    select review_id, count(*) as vote_count
    from public.review_votes
    group by review_id
) v on v.review_id = r.id;

revoke all on public.review_cards from anon, authenticated;

create or replace view public.friend_activity
with (security_invoker = true) as
select
    e.user_id       as viewer_id,
    l.id            as log_id,
    l.user_id,
    l.game_id,
    l.status,
    l.played_status,
    l.rating,
    l.hours_played,
    l.updated_at,
    p.username      as actor_username,
    p.avatar_url    as actor_avatar_url,
    p.accent        as actor_accent,
    case when not p.hide_online then p.last_seen_at end as actor_last_seen_at,
    g.title         as game_title,
    coalesce(g.box_art_url, g.cover_url) as game_cover_url,
    g.has_sexual_content as game_has_sexual_content,
    l.system_slug
from public.friend_edges e
join public.game_logs l
    on l.user_id = e.friend_id
join public.profiles p
    on p.id = l.user_id
join public.games g
    on g.id = l.game_id
where e.status = 'accepted'
  and p.profile_visibility <> 'private';

revoke all on public.friend_activity from anon, authenticated;

create or replace function public.taste_matches(p_user uuid, p_limit int default 12)
returns table (
    id uuid, username text, avatar_url text, accent text, bio text,
    last_seen_at timestamptz, shared int, agreement int
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with mine as (
        select game_id, rating from public.member_ratings where user_id = p_user
    ),
    theirs as (
        select r.user_id,
               count(*) as shared,
               avg(1 - abs(r.rating - m.rating) / 10) as agreement
        from public.member_ratings r
        join mine m on m.game_id = r.game_id
        where r.user_id <> p_user
        group by r.user_id
        having count(*) >= 3
    )
    select p.id, p.username::text, p.avatar_url, p.accent, p.bio,
           case when not p.hide_online then p.last_seen_at end,
           t.shared::int, round(t.agreement * 100)::int
    from theirs t
    join public.profiles p on p.id = t.user_id
    where p.profile_visibility = 'everyone'
      and not exists (
          select 1 from public.friendships f
          where f.status = 'accepted'
            and f.user_a_id = least(p_user, p.id)
            and f.user_b_id = greatest(p_user, p.id)
      )
    order by t.agreement * ln(1 + t.shared) desc, p.username
    limit greatest(p_limit, 0);
$$;

-- Ordered by the time they show, too, or the order would give it away.
create or replace function public.game_fans(p_game bigint, p_limit int default 8)
returns table (
    id uuid, username text, avatar_url text, accent text, bio text,
    last_seen_at timestamptz, rating numeric
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select p.id, p.username::text, p.avatar_url, p.accent, p.bio,
           s.seen, round(r.rating, 2)
    from public.member_ratings r
    join public.profiles p on p.id = r.user_id
    cross join lateral (
        select case when not p.hide_online then p.last_seen_at end as seen
    ) s
    where r.game_id = p_game
      and r.rating >= 8
      and p.profile_visibility = 'everyone'
    order by r.rating desc, s.seen desc nulls last, p.username
    limit greatest(p_limit, 0);
$$;

create or replace function public.shared_players(p_user uuid, p_limit int default 6)
returns table (
    id uuid, username text, avatar_url text, accent text, bio text,
    last_seen_at timestamptz, shared int, game_ids bigint[]
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with mine as (
        select distinct l.game_id, g.log_count,
               coalesce(g.box_art_url, g.cover_url) is not null as has_cover
        from public.game_logs l
        join public.games g on g.id = l.game_id
        where l.user_id = p_user
          and l.status in ('played', 'playing')
          and not g.has_sexual_content
    ),
    both_play as (
        select distinct l.user_id, m.game_id, m.log_count, m.has_cover
        from public.game_logs l
        join mine m on m.game_id = l.game_id
        where l.user_id <> p_user
          and l.status in ('played', 'playing')
    ),
    theirs as (
        select b.user_id,
               count(*) as shared,
               (array_agg(b.game_id
                          order by b.has_cover desc, b.sharers, b.log_count desc,
                                   b.game_id))[1:5]
                   as game_ids
        from (
            select *, count(*) over (partition by game_id) as sharers
            from both_play
        ) b
        group by b.user_id
    )
    select p.id, p.username::text, p.avatar_url, p.accent, p.bio,
           s.seen, t.shared::int, t.game_ids
    from theirs t
    join public.profiles p on p.id = t.user_id
    cross join lateral (
        select case when not p.hide_online then p.last_seen_at end as seen
    ) s
    where p.profile_visibility = 'everyone'
      and not exists (
          select 1 from public.friendships f
          where f.status = 'accepted'
            and f.user_a_id = least(p_user, p.id)
            and f.user_b_id = greatest(p_user, p.id)
      )
    order by t.shared desc, s.seen desc nulls last, p.username
    limit greatest(p_limit, 0);
$$;

revoke execute on function public.taste_matches(uuid, int)
    from anon, authenticated, public;
revoke execute on function public.game_fans(bigint, int)
    from anon, authenticated, public;
revoke execute on function public.shared_players(uuid, int)
    from anon, authenticated, public;
