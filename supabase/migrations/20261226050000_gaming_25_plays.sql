-- A Gaming 25 is picked once and forgotten. Five games played since its
-- owner last changed it is a fair moment to ask whether any belongs in it.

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

-- How many games they've played since, this one included. Null when it
-- doesn't count: no grid, a game already in it, or one they'd played before.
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
begin
    -- Held, so two saves at once can't both be the fifth.
    select updated_at into since
    from public.gaming_25s where user_id = p_user
    for update;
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

    delete from public.gaming_25_plays
    where user_id = p_user and played_at <= since;

    insert into public.gaming_25_plays (user_id, game_id)
    values (p_user, p_game)
    on conflict do nothing;
    if not found then
        return null;
    end if;
    return (select count(*) from public.gaming_25_plays where user_id = p_user);
end;
$$;
revoke execute on function public.record_gaming_25_play(uuid, bigint, bigint)
    from anon, authenticated, public;
