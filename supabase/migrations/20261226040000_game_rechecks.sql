-- The daily look at coming games wrote every one of the 200 it read back,
-- changed or not, only to move synced_at along. Each write leaves the old
-- row and its index entries behind, and the games table is nearly the whole
-- database. When a game was last looked at is kept here instead, so the big
-- row is written only when IGDB says something new.

set search_path = pg_catalog, public;

create table public.game_rechecks (
    game_id bigint primary key references public.games (id) on delete cascade,
    checked_at timestamptz not null default now()
);
alter table public.game_rechecks enable row level security;
revoke all on public.game_rechecks from anon, authenticated;

-- Out within the last month or still to come, the longest unread first.
create or replace function public.games_to_recheck(p_limit int)
returns table (igdb_id bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select g.igdb_id::bigint
    from public.games g
    left join public.game_rechecks r on r.game_id = g.id
    where g.igdb_id is not null
      and g.release_date >= current_date - 30
      and coalesce(greatest(r.checked_at, g.synced_at), '-infinity')
          < now() - interval '2 days'
    order by greatest(r.checked_at, g.synced_at) nulls first, g.id
    limit p_limit;
$$;
revoke execute on function public.games_to_recheck(int) from anon, authenticated, public;

create or replace function public.mark_games_rechecked(p_igdb_ids bigint[])
returns void
language sql
security definer
set search_path = pg_catalog, public
as $$
    insert into public.game_rechecks (game_id)
    select id from public.games where igdb_id = any (p_igdb_ids)
    on conflict (game_id) do update set checked_at = now();
$$;
revoke execute on function public.mark_games_rechecked(bigint[]) from anon, authenticated, public;
