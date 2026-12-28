-- The People page in one answer: the one member who rates most like you
-- across the top, then a few more, each with the games you share. It joins
-- what taste_matches and shared_players say apart, which stay for the tabs
-- still open and the suggestions that read them.
--
-- Being put at the top of someone's page asks more of a member than being
-- on a list, so this is stricter than either: open profiles only, nobody
-- blocked either way, nobody already asked, declined or a friend, and nobody
-- who wouldn't take a request from this member. Adult games count for
-- nothing and are never named. The picture is only ever of a game known to
-- be rated for teenagers or younger.

set search_path = pg_catalog, public;

create or replace function public.people_like_you(p_user uuid, p_limit int default 13)
returns table (
    id uuid, username text, avatar_url text, accent text, bio text,
    last_seen_at timestamptz, shared int, agreement int, game_ids bigint[],
    art_game_id bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with mine as (
        select l.game_id, avg(l.rating) as rating
        from public.game_logs l
        join public.games g on g.id = l.game_id
        where l.user_id = p_user
          and (l.status in ('played', 'playing') or l.rating is not null)
          and not g.has_sexual_content
        group by l.game_id
    ),
    known as (
        select m.game_id, m.rating, g.log_count,
               coalesce(g.box_art_url, g.cover_url) is not null as has_cover,
               coalesce(g.esrb_rating in ('Mature', 'Adults Only'), false)
                   or coalesce(g.pegi_rating = '18', false) as grown,
               g.banner_url is not null
                   and (coalesce(g.esrb_rating in
                            ('Early Childhood', 'Everyone', 'Everyone 10+', 'Teen'), false)
                        or coalesce(g.pegi_rating in ('3', '7', '12'), false))
                   as teen_art,
               coalesce(g.release_date >= '2010-01-01', false) as sharp
        from mine m
        join public.games g on g.id = m.game_id
    ),
    both_know as (
        select l.user_id, k.game_id, k.log_count, k.has_cover, k.grown,
               k.teen_art and not k.grown as teen_art, k.sharp,
               k.rating as my_rating, avg(l.rating) as their_rating
        from public.game_logs l
        join known k on k.game_id = l.game_id
        where l.user_id <> p_user
          and (l.status in ('played', 'playing') or l.rating is not null)
        group by l.user_id, k.game_id, k.log_count, k.has_cover, k.grown,
                 k.teen_art, k.sharp, k.rating
    ),
    theirs as (
        select b.user_id,
               count(*) as shared,
               count(b.my_rating + b.their_rating) as rated,
               avg(1 - abs(b.my_rating - b.their_rating) / 10) as agreement,
               -- The games the fewest others share, so neighbours differ.
               (array_agg(b.game_id
                          order by b.has_cover desc, b.grown, b.sharers,
                                   b.log_count desc, b.game_id))[1:4]
                   as game_ids,
               -- What the two of them like best, from the games whose
               -- pictures hold up across a whole screen if there is one.
               (array_agg(b.game_id
                          order by b.sharp desc, b.my_rating + b.their_rating desc nulls last,
                                   b.log_count desc, b.game_id)
                    filter (where b.teen_art))[1] as art_game_id
        from (
            select *, count(*) over (partition by game_id) as sharers
            from both_know
        ) b
        group by b.user_id
    ),
    scored as (
        select t.*,
               -- Three games rated by both, and closer than three points
               -- apart on average, before anyone is said to rate like you.
               case when t.rated >= 3 and t.agreement >= 0.7
                    then t.agreement end as match
        from theirs t
    )
    select p.id, p.username::text, p.avatar_url, p.accent, p.bio,
           s.seen, t.shared::int, round(t.match * 100)::int, t.game_ids,
           t.art_game_id
    from scored t
    join public.profiles p on p.id = t.user_id
    cross join lateral (
        select case when not p.hide_online then p.last_seen_at end as seen
    ) s
    where p.profile_visibility = 'everyone'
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
    order by t.match * ln(1 + t.rated) desc nulls last, t.shared desc,
             s.seen desc nulls last, p.username
    limit greatest(p_limit, 0);
$$;

revoke execute on function public.people_like_you(uuid, int)
    from anon, authenticated, public;
