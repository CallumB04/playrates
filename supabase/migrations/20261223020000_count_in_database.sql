-- Two reads that fetched rows only to count or sift them in the API.

set search_path = pg_catalog, public;

-- Tasks count what a member did in a period, by ledger source, less
-- anything taken back. As nudge_candidates counts them.
create or replace function public.count_xp_sources(
    p_user uuid, p_from timestamptz, p_to timestamptz
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select coalesce(jsonb_object_agg(source, n), '{}')
    from (
        select e.source, count(*) as n
        from public.xp_events e
        where e.user_id = p_user
          and not e.data ? 'revoked'
          and e.created_at >= p_from and e.created_at < p_to
        group by e.source
    ) x;
$$;

-- A member's games, narrowed by title, console, genre or what another
-- member has logged too. The API gathered the matching ids and sent them
-- back as a filter, which a big enough shelf made too long to send.
-- Null leaves a filter out. Ordering and paging are the caller's.
create or replace function public.shelf_rollups(
    p_user uuid,
    p_status text default null,
    p_title text default null,
    p_systems text[] default null,
    p_genres text[] default null,
    p_common uuid default null
)
returns setof public.game_log_rollups
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select r.*
    from public.game_log_rollups r
    where r.user_id = p_user
      and (p_status is null or p_status = any (r.statuses))
      and (p_title is null or r.game_title ilike p_title)
      -- A console is one log's, so only a log on this shelf counts: a game
      -- played on one and wished for on another is on the wishlist for the
      -- second alone.
      and (p_systems is null or exists (
          select 1 from public.game_logs l
          where l.user_id = p_user and l.game_id = r.game_id
            and l.system_slug = any (p_systems)
            and (p_status is null or l.status = p_status)))
      and (p_genres is null or exists (
          select 1 from public.game_genres gg
          where gg.game_id = r.game_id and gg.genre_slug = any (p_genres)))
      -- Any log of theirs counts, wishlist included.
      and (p_common is null or exists (
          select 1 from public.game_logs c
          where c.user_id = p_common and c.game_id = r.game_id));
$$;

revoke execute on function public.count_xp_sources(uuid, timestamptz, timestamptz)
    from anon, authenticated, public;
revoke execute on function public.shelf_rollups(uuid, text, text, text[], text[], uuid)
    from anon, authenticated, public;
