-- The small offers made at the moment they make sense: a game rated 9 or 10
-- for the favourites, a finished one for a review, a friend's review of it or
-- the backlog's next game, and, on someone's second day, how many people here
-- love a game they love. Each is made once.

set search_path = pg_catalog, public;

-- What has been offered. Kept with the account rather than the browser, so a
-- no on the phone is a no on the computer too.
create table public.follow_ups (
    user_id uuid not null references public.profiles (id) on delete cascade,
    kind text not null,
    game_id bigint not null references public.games (id) on delete cascade,
    made_at timestamptz not null default now(),
    primary key (user_id, kind, game_id),
    constraint follow_ups_kind check (kind in ('favourite', 'review', 'friend', 'next', 'loved_too'))
);
-- One offer a game, whichever it was, and one second-day note ever.
create unique index follow_ups_one_offer_idx on public.follow_ups (user_id, game_id)
    where kind <> 'loved_too';
create unique index follow_ups_one_note_idx on public.follow_ups (user_id)
    where kind = 'loved_too';
create index follow_ups_game_idx on public.follow_ups (game_id);
alter table public.follow_ups enable row level security;
revoke all on public.follow_ups from anon, authenticated;

-- What decides whether a game is worth an offer. The friend is one whose
-- profile and review of it this person could open anyway, the newest first,
-- and the backlog is what the picker would pick from.
create or replace function public.follow_up_facts(p_user uuid, p_game bigint)
returns table (
    rating numeric, finished boolean, reviewed boolean,
    favourite boolean, favourites int, adult boolean,
    title text, cover_url text,
    friend text, friend_id uuid, friend_review_id bigint,
    backlog int, last_offer text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select max(l.rating),
           coalesce(bool_or(l.played_status in ('finished', 'mastered')), false),
           exists (select 1 from public.reviews r
                   where r.user_id = p_user and r.game_id = p_game),
           exists (select 1 from public.favourite_games f
                   where f.user_id = p_user and f.game_id = p_game),
           (select count(*)::int from public.favourite_games f where f.user_id = p_user),
           g.has_sexual_content, g.title, coalesce(g.box_art_url, g.cover_url),
           theirs.username, theirs.id, theirs.review_id,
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
           (select o.kind from public.follow_ups o
            where o.user_id = p_user and o.kind <> 'loved_too'
            order by o.made_at desc
            limit 1)
    from public.games g
    join public.game_logs l on l.game_id = g.id and l.user_id = p_user
    left join lateral (
            select other.username::text, other.id, r.id as review_id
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
    group by g.id, theirs.username, theirs.id, theirs.review_id;
$$;

-- Everyone on their second day who loves a game that others here do too,
-- with the game they rated highest. The people counted are the ones its page
-- names: rated it 8 or more, with a profile open to everyone. Claimed as
-- it's read, so a second run finds nobody. A day missed is made up for the
-- next, and after that it's let go.
create or replace function public.claim_loved_too(
    p_now timestamptz default now(), p_limit int default 200
)
returns table (user_id uuid, game_id bigint, title text, cover_url text, people int)
language sql
security definer
set search_path = pg_catalog, public
as $$
    with found as (
        select p.id, best.*
        from public.profiles p
        cross join lateral (
            select g.id as game, m.rating as mine, g.title, coalesce(g.box_art_url, g.cover_url) as cover,
                   (select count(*)::int
                    from public.member_ratings o
                    join public.profiles other on other.id = o.user_id
                    where o.game_id = g.id
                      and o.user_id <> p.id
                      and o.rating >= 8
                      and other.profile_visibility = 'everyone'
                      and not exists (
                          select 1 from public.blocks b
                          where (b.blocker_id = p.id and b.blocked_id = other.id)
                             or (b.blocker_id = other.id and b.blocked_id = p.id)
                      )) as others
            from public.member_ratings m
            join public.games g on g.id = m.game_id
            where m.user_id = p.id
              and m.rating >= 8
              and not g.has_sexual_content
        ) best
        where p.created_at > p_now - interval '3 days'
          and p.created_at <= p_now - interval '1 day'
          and p.username_chosen_at is not null
          -- One other person isn't "people".
          and best.others >= 2
          and not exists (select 1 from public.follow_ups f
                          where f.user_id = p.id and f.kind = 'loved_too')
    ),
    ranked as (
        select f.*, row_number() over (
            partition by f.id
            order by f.mine desc, f.others desc, f.game
        ) as n
        from found f
    ),
    claimed as (
        insert into public.follow_ups (user_id, kind, game_id)
        select r.id, 'loved_too', r.game from ranked r
        where r.n = 1
        order by r.id
        limit p_limit
        on conflict do nothing
        returning follow_ups.user_id, follow_ups.game_id
    )
    select c.user_id, c.game_id, r.title, r.cover, r.others
    from claimed c
    join ranked r on r.id = c.user_id and r.game = c.game_id;
$$;

revoke execute on function
    public.follow_up_facts(uuid, bigint),
    public.claim_loved_too(timestamptz, int)
    from anon, authenticated, public;
