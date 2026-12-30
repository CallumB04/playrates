-- The small offers made at the moment they make sense: a game rated 9 or 10
-- for the favourites, and one they're done with for a review, a friend's
-- review of it or the backlog's next game. Each is made once.

set search_path = pg_catalog, public;

-- What has been offered. Kept with the account rather than the browser, so a
-- no on the phone is a no on the computer too.
create table public.follow_ups (
    user_id uuid not null references public.profiles (id) on delete cascade,
    kind text not null,
    game_id bigint not null references public.games (id) on delete cascade,
    made_at timestamptz not null default now(),
    primary key (user_id, kind, game_id),
    constraint follow_ups_kind check (kind in ('favourite', 'review', 'friend', 'next'))
);
-- One offer a game, whichever it was.
create unique index follow_ups_one_offer_idx on public.follow_ups (user_id, game_id);
create index follow_ups_game_idx on public.follow_ups (game_id);
alter table public.follow_ups enable row level security;
revoke all on public.follow_ups from anon, authenticated;

-- What decides whether a game is worth an offer. The friend is one whose
-- profile and review of it this person could open anyway, the newest first.
-- The backlog is what the picker would pick from, and is only worth asking
-- about while nothing else is being played.
create or replace function public.follow_up_facts(p_user uuid, p_game bigint)
returns table (
    rating numeric, done boolean, reviewed boolean,
    favourite boolean, favourites int, adult boolean,
    friend text, friend_review_id bigint,
    backlog int, playing int, last_offer text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select max(l.rating),
           coalesce(bool_or(l.played_status in ('finished', 'mastered', 'shelved', 'retired')), false),
           exists (select 1 from public.reviews r
                   where r.user_id = p_user and r.game_id = p_game),
           exists (select 1 from public.favourite_games f
                   where f.user_id = p_user and f.game_id = p_game),
           (select count(*)::int from public.favourite_games f where f.user_id = p_user),
           g.has_sexual_content, theirs.username, theirs.review_id,
           (select count(distinct b.game_id)::int
            from public.game_logs b
            join public.games waiting on waiting.id = b.game_id
            where b.user_id = p_user
              and b.status = 'backlog'
              and b.game_id <> p_game
              and not waiting.has_sexual_content
              and not exists (select 1 from public.game_logs on_the_go
                              where on_the_go.user_id = p_user
                                and on_the_go.game_id = b.game_id
                                and on_the_go.status = 'playing')),
           (select count(distinct p.game_id)::int from public.game_logs p
            where p.user_id = p_user and p.status = 'playing' and p.game_id <> p_game),
           (select o.kind from public.follow_ups o
            where o.user_id = p_user
            order by o.made_at desc
            limit 1)
    from public.games g
    join public.game_logs l on l.game_id = g.id and l.user_id = p_user
    left join lateral (
            select other.username::text, r.id as review_id
            from public.friendships f
            join public.profiles other
              on other.id = case when f.user_a_id = p_user then f.user_b_id else f.user_a_id end
            join public.reviews r on r.user_id = other.id and r.game_id = p_game and r.is_public
            where p_user in (f.user_a_id, f.user_b_id)
              and f.status = 'accepted'
              and other.profile_visibility in ('everyone', 'friends')
              and not exists (
                  select 1 from public.blocks b
                  where (b.blocker_id = p_user and b.blocked_id = other.id)
                     or (b.blocker_id = other.id and b.blocked_id = p_user)
              )
            order by r.created_at desc, r.id desc
            limit 1
    ) theirs on true
    where g.id = p_game
    group by g.id, theirs.username, theirs.review_id;
$$;

revoke execute on function public.follow_up_facts(uuid, bigint)
    from anon, authenticated, public;
