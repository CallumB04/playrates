-- When IGDB was last asked for one game's time to beat on its own: when its
-- page was first opened without one, or by a backfill. A game IGDB has no
-- times for is then left alone for a while, rather than asked on every
-- visit. The daily job's full list keeps the rest current.

set search_path = pg_catalog, public;

alter table public.games
    add column if not exists time_to_beat_checked_at timestamptz;

/* Quietly, as set_games_time_to_beat: asking is no change to the page. */
create or replace function public.mark_games_time_to_beat_checked(p_ids bigint[])
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    perform set_config('playrates.quiet_update', 'on', true);
    update public.games
    set time_to_beat_checked_at = now()
    where id = any(p_ids);
    perform set_config('playrates.quiet_update', 'off', true);
end;
$$;

revoke execute on function public.mark_games_time_to_beat_checked(bigint[])
    from anon, authenticated, public;
