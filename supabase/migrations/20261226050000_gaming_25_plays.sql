-- A Gaming 25 is picked once and forgotten, so its owner is asked now and
-- then whether it's due a change. Asked as a friend would: when they've just
-- finished something, not on a schedule, and less often when they don't
-- take it up.

set search_path = pg_catalog, public;

-- Games played since the grid last changed, and no longer than that.
create table public.gaming_25_plays (
    user_id uuid not null references public.gaming_25s (user_id) on delete cascade,
    game_id bigint not null references public.games (id) on delete cascade,
    played_at timestamptz not null default now(),
    primary key (user_id, game_id)
);
create index gaming_25_plays_game_idx on public.gaming_25_plays (game_id);
alter table public.gaming_25_plays enable row level security;
revoke all on public.gaming_25_plays from anon, authenticated;

-- When they were last asked, and how many times since the grid last changed.
create table public.gaming_25_asks (
    user_id uuid primary key references public.gaming_25s (user_id) on delete cascade,
    asked_at timestamptz not null default now(),
    times int not null default 1
);
alter table public.gaming_25_asks enable row level security;
revoke all on public.gaming_25_asks from anon, authenticated;

-- Counts a game just played. When it's a good moment to ask about the grid,
-- how many they've played since it changed, and the ask is written down;
-- otherwise null.
create or replace function public.record_gaming_25_play(
    p_user uuid,
    p_game bigint,
    p_log bigint
)
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    since timestamptz;
    played int;
    last public.gaming_25_asks;
begin
    -- Held, so two saves at once can't both ask.
    select updated_at into since
    from public.gaming_25s where user_id = p_user
    for update;
    -- No grid, a game already in it, or one they'd played before.
    if not found
       or not exists (select 1 from public.gaming_25_picks where user_id = p_user)
       or exists (select 1 from public.gaming_25_picks
                  where user_id = p_user and game_id = p_game)
       or exists (select 1 from public.game_logs
                  where user_id = p_user and game_id = p_game
                    and status = 'played' and id <> p_log)
    then
        return null;
    end if;

    -- A change to the grid starts everything again.
    delete from public.gaming_25_plays
    where user_id = p_user and played_at <= since;
    delete from public.gaming_25_asks
    where user_id = p_user and asked_at <= since;

    insert into public.gaming_25_plays (user_id, game_id)
    values (p_user, p_game)
    on conflict do nothing;
    if not found then
        return null;
    end if;
    select count(*) into played from public.gaming_25_plays where user_id = p_user;

    -- Five to eight games, a different number each time round, and never
    -- within a week of them changing it.
    if played < 5 + (hashtext(p_user::text || since::text) & 3)
       or since > now() - interval '7 days'
       or exists (select 1 from public.notifications
                  where user_id = p_user and kind = 'gaming_25_nudge'
                    and read_at is null and archived_at is null)
    then
        return null;
    end if;

    select * into last from public.gaming_25_asks where user_id = p_user;
    if found then
        -- Two weeks, then four, then eight, and at least three more games.
        if last.asked_at > now() - interval '7 days' * power(2, least(last.times, 4))
           or (select count(*) from public.gaming_25_plays
               where user_id = p_user and played_at > last.asked_at) < 3
        then
            return null;
        end if;
        update public.gaming_25_asks
        set asked_at = now(), times = times + 1 where user_id = p_user;
    else
        insert into public.gaming_25_asks (user_id) values (p_user);
    end if;
    return played;
end;
$$;
revoke execute on function public.record_gaming_25_play(uuid, bigint, bigint)
    from anon, authenticated, public;
