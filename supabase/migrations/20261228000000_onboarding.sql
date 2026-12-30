-- The new onboarding. A new member says what brings them here, goes through
-- two screens that follow from it, and can leave at any step and pick it up
-- on another device. So the answer and the step are kept with the account,
-- the games each step offers are prepared once a day rather than worked out
-- while someone waits, and nobody is open to everyone, or shown online to
-- strangers, before they've chosen to be.

set search_path = pg_catalog, public;

-- ------------------------------------------------------------ the answers

create table public.onboardings (
    -- Goes with the account.
    user_id uuid primary key references public.profiles (id) on delete cascade,
    -- What brings them here: now, and as first answered.
    aim text,
    first_aim text,
    aim_at timestamptz,
    -- Where they'd pick it up again.
    step text not null default 'question',
    genres text[] not null default '{}',
    device text,
    started_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    finished_at timestamptz,
    constraint onboardings_aim check (aim in ('played', 'backlog', 'new', 'around')),
    constraint onboardings_first_aim check (first_aim in ('played', 'backlog', 'new', 'around')),
    constraint onboardings_device check (device in ('phone', 'computer')),
    constraint onboardings_step check (length(step) <= 24),
    constraint onboardings_genres check (cardinality(genres) <= 12)
);
create index onboardings_aim_idx on public.onboardings (aim);
alter table public.onboardings enable row level security;
revoke all on public.onboardings from anon, authenticated;

-- The new steps beside the old six, whose names they don't share, so the
-- figures of the two never mix and a tab from before still saves.
alter table public.welcome_events
    drop constraint welcome_events_step,
    add constraint welcome_events_step check (step in (
        'you', 'privacy', 'games', 'rate', 'tour', 'done',
        'question', 'played', 'played_rate', 'backlog', 'spin', 'genres',
        'wishlist', 'import', 'look', 'visibility', 'finish'
    )),
    drop constraint welcome_events_action,
    add constraint welcome_events_action check (action in (
        'open', 'next', 'skip', 'pass', 'import', 'back', 'stop'
    )),
    -- Which import it was: steam or sheet.
    add column detail text
        constraint welcome_events_detail check (detail in ('steam', 'sheet'));

-- Only what's given changes. The first answer and when it was given stay.
create or replace function public.save_onboarding(
    p_user uuid, p_aim text, p_step text, p_genres text[], p_device text
)
returns public.onboardings
language sql
security definer
set search_path = pg_catalog, public
as $$
    insert into public.onboardings as o
        (user_id, aim, first_aim, aim_at, step, genres, device, finished_at)
    values (p_user, p_aim, p_aim, case when p_aim is not null then now() end,
            coalesce(p_step, 'question'), coalesce(p_genres, '{}'), p_device,
            case when p_step = 'finish' then now() end)
    on conflict (user_id) do update set
        aim = coalesce(p_aim, o.aim),
        first_aim = coalesce(o.first_aim, p_aim),
        aim_at = coalesce(o.aim_at, case when p_aim is not null then now() end),
        step = coalesce(p_step, o.step),
        genres = coalesce(p_genres, o.genres),
        device = coalesce(o.device, p_device),
        updated_at = now(),
        finished_at = coalesce(o.finished_at, case when p_step = 'finish' then now() end)
    returning *;
$$;
revoke execute on function public.save_onboarding(uuid, text, text, text[], text)
    from anon, authenticated, public;

-- ---------------------------------------------- closed until they've chosen

-- Asked near the end, so until then a new profile is open to friends alone.
alter table public.profiles alter column profile_visibility set default 'friends';

-- Hidden from everyone, or from everyone but friends. hide_online stays the
-- one thing every list of strangers reads, so none of them can forget.
alter table public.profiles add column online_to_friends boolean not null default false;
alter table public.profiles
    alter column hide_online set default true,
    alter column online_to_friends set default true;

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
    case when not p.hide_online or p.online_to_friends then p.last_seen_at end as actor_last_seen_at,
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

-- ------------------------------------------------------ the games offered

-- Three of the twelve kinds aren't genres anywhere in the catalogue, so
-- they're chosen by hand: cosy and sandbox, and horror, where every one is
-- fit for a 13-year-old. By IGDB's id, which is the same on every database.
create table public.welcome_picks (
    genre text not null,
    igdb_id bigint not null,
    primary key (genre, igdb_id)
);
alter table public.welcome_picks enable row level security;
revoke all on public.welcome_picks from anon, authenticated;

insert into public.welcome_picks (genre, igdb_id)
select 'cosy', unnest(array[
    17000, 109462, 116753, 72813, 2687, 16287, 115843, 119304, 138590, 43165,
    27744, 135789, 151467, 152180, 145937, 141704, 134799, 186597, 135919,
    117008, 198506, 191797, 152243, 143061, 145796, 366893, 329865, 144800,
    140427, 134324, 115421, 335439, 217555, 225426, 254871, 250622, 228516,
    140500, 144098, 191747, 305019, 305156, 196769, 152196, 120300, 151673,
    27366, 133208, 140669, 117013, 293035, 246909, 165385, 267648, 105443,
    217553, 145482, 67195, 1352
]::bigint[])
union all
select 'horror', unnest(array[
    109455, 254328, 90109, 2485, 9174, 121760, 262529, 1331, 9254, 107315,
    320140, 17832, 165351, 164867, 14587, 145784, 10148, 8499, 138933, 312859,
    18167, 135991, 28311, 120163, 5637, 5638, 76960, 194682, 126725, 7642,
    119247, 185241, 140637, 151134, 172023, 8682, 132516, 145099
]::bigint[])
union all
select 'sandbox', unnest(array[
    121, 1879, 9066, 3212, 3225, 3278, 17269, 151665, 7046, 104967, 1058, 3019,
    115276, 3102, 90558, 2140, 27082, 82117, 19542, 18829, 13205, 125624,
    113360, 117717, 9047, 248643, 122666, 10910, 3239, 152064, 54548, 24069,
    152127, 152424, 139078, 20392, 11155, 305003, 11813, 348187, 313595,
    126381, 29667, 308099, 138341, 305003
]::bigint[])
on conflict do nothing;

create table public.welcome_games (
    -- played, backlog or wishlist.
    list text not null,
    -- Only the wishlist is by genre; '' for the others.
    genre text not null,
    game_id bigint not null references public.games (id) on delete cascade,
    -- popular, lesser or upcoming.
    kind text not null,
    rank int not null,
    primary key (list, genre, game_id)
);
create index welcome_games_rank_idx on public.welcome_games (list, genre, rank);
create index welcome_games_game_idx on public.welcome_games (game_id);
alter table public.welcome_games enable row level security;
revoke all on public.welcome_games from anon, authenticated;

-- Prepares every list again, run daily. Whoever sees these may be 13 and
-- didn't ask for any of them: nothing rated for adults, and nothing without
-- a rating unless it was chosen by hand, or isn't out yet and the rest of its
-- series is fit for them.
create or replace function public.refresh_welcome_games()
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    kept int;
begin
    create temp table fresh on commit drop as
    with fit as (
        select g.id, g.igdb_id, g.series_id, g.release_date, g.log_count,
               g.genre_slugs, coalesce(g.acclaim, 0) as acclaim,
               coalesce(g.igdb_rating_count, 0) as known,
               coalesce(g.esrb_rating, '') in ('Everyone', 'Everyone 10+', 'Teen', 'Early Childhood')
                   or coalesce(g.pegi_rating, '') in ('3', '7', '12') as rated,
               coalesce(g.release_date > current_date, false) as coming
        from public.games g
        where not g.has_sexual_content
          and coalesce(g.box_art_url, g.cover_url) is not null
          and coalesce(g.esrb_rating, '') not in ('Mature', 'Adults Only')
          and coalesce(g.pegi_rating, '') not in ('16', '18')
    ),
    fit_series as (
        select series_id from public.games
        where series_id is not null
        group by series_id
        having bool_or(esrb_rating in ('Everyone', 'Everyone 10+', 'Teen'))
           and not coalesce(bool_or(esrb_rating in ('Mature', 'Adults Only')
                                    or pegi_rating in ('16', '18') or has_sexual_content), false)
    ),
    -- What our genres are called in the catalogue.
    called as (
        select * from (values
            ('adventure', array['adventure']),
            ('shooter', array['shooter']),
            ('rpg', array['role-playing-rpg']),
            ('platformer', array['platform']),
            ('racing', array['racing']),
            ('sports', array['sport']),
            ('puzzle', array['puzzle']),
            ('strategy', array['strategy', 'real-time-strategy-rts', 'turn-based-strategy-tbs', 'tactical']),
            ('fighting', array['fighting'])
        ) as c (genre, slugs)
    ),
    within as (
        select c.genre, f.*, false as picked
        from called c
        join fit f on f.genre_slugs && c.slugs
        union all
        select p.genre, f.*, true
        from public.welcome_picks p
        join fit f on f.igdb_id = p.igdb_id
    ),
    sorted as (
        select genre, id, 'upcoming' as kind,
               row_number() over (partition by genre order by log_count desc, release_date, id) as n
        from within
        where coming and genre <> 'horror'
          and (picked or rated or series_id in (select series_id from fit_series))
        union all
        -- Two of a series at most, or a genre is five of the same.
        select genre, id, 'popular',
               row_number() over (partition by genre order by known + 20 * log_count desc, id)
        from (
            select *, row_number() over (partition by genre, coalesce(series_id, -id)
                                         order by known desc, id) as of_series
            from within
            where not coming and (picked or (rated and acclaim >= 70 and known >= 300))
        ) p
        where of_series <= 2
          and (not picked or known >= 150)
        union all
        select genre, id, 'lesser',
               row_number() over (partition by genre order by acclaim desc, known desc, id)
        from within
        where not coming
          and case when picked then known < 150
                   else rated and acclaim >= 78 and known between 20 and 299 end
    ),
    wished as (
        -- In sixes: three everyone knows, two they may not, one to come.
        select genre, id, kind,
               ((n - 1) / case kind when 'popular' then 3 when 'lesser' then 2 else 1 end) * 6
               + case kind
                     when 'popular' then (array[1, 3, 5])[(n - 1) % 3 + 1]
                     when 'lesser' then (array[2, 6])[(n - 1) % 2 + 1]
                     else 4 end as rank
        from sorted
        where n <= case kind when 'popular' then 45 when 'lesser' then 30 else 15 end
    ),
    known_ones as (
        select id, row_number() over (order by known + 20 * log_count desc, id) as rank
        from (
            select *, row_number() over (partition by coalesce(series_id, -id)
                                         order by known + 20 * log_count desc, id) as of_series
            from fit where rated and not coming
        ) f
        where of_series <= 2
    ),
    -- Games people buy and mean to get round to: well liked, and not old.
    waiting as (
        select id, row_number() over (order by known + 20 * log_count desc, id) as rank
        from (
            select *, row_number() over (partition by coalesce(series_id, -id)
                                         order by known + 20 * log_count desc, id) as of_series
            from fit
            where rated and not coming and acclaim >= 76
              and release_date > current_date - interval '5 years'
        ) f
        where of_series <= 1
    )
    select 'wishlist'::text as list, genre, id as game_id, kind, rank::int as rank from wished
    union all
    select 'played', '', id, 'popular', rank::int from known_ones where rank <= 120
    union all
    select 'backlog', '', id, 'popular', rank::int from waiting where rank <= 120;

    get diagnostics kept = row_count;
    -- An empty catalogue leaves yesterday's lists as they were.
    if kept > 0 then
        delete from public.welcome_games;
        insert into public.welcome_games (list, genre, game_id, kind, rank)
        select list, genre, game_id, kind, rank from fresh
        on conflict do nothing;
    end if;
    drop table fresh;
    return kept;
end;
$$;

-- One list, a page at a time. Several genres take turns, so three of them
-- don't come out as all of one and then all of the next.
create or replace function public.welcome_list(
    p_list text, p_genres text[], p_limit int, p_offset int
)
returns table (game_id bigint, kind text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select w.game_id, min(w.kind)
    from public.welcome_games w
    where w.list = p_list
      and w.genre = any (case when p_list = 'wishlist' then p_genres else array[''] end)
    group by w.game_id
    order by min(w.rank * 100 + coalesce(array_position(p_genres, w.genre), 0)), w.game_id
    limit least(p_limit, 60) offset greatest(p_offset, 0);
$$;

revoke execute on function
    public.refresh_welcome_games(),
    public.welcome_list(text, text[], int, int)
    from anon, authenticated, public;

select public.refresh_welcome_games();
