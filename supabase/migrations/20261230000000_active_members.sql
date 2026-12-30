-- Someone to meet for a member nobody matches yet, such as anybody on their
-- first day: who has done the most here this past month, by the XP that
-- logging, reviewing and talking all earn, then by all they've ever earned, so
-- a quiet month still has somebody in it.
--
-- The same people may be shown as by people_like_you: open profiles only,
-- nobody blocked either way, nobody already asked, declined or a friend, and
-- nobody who wouldn't take a request from this member. Adult games are never
-- named.

set search_path = pg_catalog, public;

create or replace function public.active_members(p_user uuid, p_limit int default 12)
returns table (
    id uuid, username text, avatar_url text, accent text, bio text,
    last_seen_at timestamptz, xp int, game_ids bigint[]
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with earned as (
        select e.user_id, sum(e.xp)::int as xp,
               coalesce(sum(e.xp) filter (where e.created_at > now() - interval '30 days'), 0) as lately
        from public.xp_events e
        group by e.user_id
        having sum(e.xp) > 0
    )
    select p.id, p.username::text, p.avatar_url, p.accent, p.bio,
           case when not p.hide_online then p.last_seen_at end,
           e.xp, coalesce(g.ids, '{}')
    from earned e
    join public.profiles p on p.id = e.user_id
    -- What they like best, the favourites they've put on show first.
    cross join lateral (
        select array_agg(best.id order by best.n) as ids
        from (
            select x.id, row_number() over (order by f.position nulls last, l.rating desc nulls last, x.id) as n
            from (select game_id, max(rating) as rating
                  from public.game_logs
                  where user_id = p.id and status in ('played', 'playing')
                  group by game_id) l
            join public.games x on x.id = l.game_id
            left join public.favourite_games f on f.user_id = p.id and f.game_id = l.game_id
            where not x.has_sexual_content
              and coalesce(x.box_art_url, x.cover_url) is not null
            order by n
            limit 3
        ) best
    ) g
    where p.id <> p_user
      and p.profile_visibility = 'everyone'
      and p.onboarded_at is not null
      and not exists (
          select 1 from public.friendships f
          where f.user_a_id = least(p_user, p.id)
            and f.user_b_id = greatest(p_user, p.id)
      )
      and not exists (
          select 1 from public.blocks b
          where (b.blocker_id = p_user and b.blocked_id = p.id)
             or (b.blocker_id = p.id and b.blocked_id = p_user)
      )
      and (p.friend_requests_from = 'everyone'
           or (p.friend_requests_from = 'friends_of_friends'
               and public.have_mutual_friend(p_user, p.id)))
    order by e.lately desc, e.xp desc, p.username
    limit greatest(p_limit, 0);
$$;

revoke execute on function public.active_members(uuid, int)
    from anon, authenticated, public;
