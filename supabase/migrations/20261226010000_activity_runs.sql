-- One evening of logging 14 games filled the admin's activity page with 14
-- rows. The same person doing the same thing on the same day is one row now.
-- Gathered here rather than in the browser: an import of 500 games is a
-- dozen pages of events before the next thing anyone did.

set search_path = pg_catalog, public;

-- What has to match, beside the person, the kind and the day. "Finished 14
-- games" can't hold one that was wishlisted, nor "added 5 games to a list"
-- two lists.
-- A view rather than a function, so it folds into the queries that read it:
-- called a row at a time it was most of their cost.
create view public.activity_run_keys
with (security_invoker = true) as
select e.id, e.actor_id, e.kind, e.game_id, e.created_at,
    case
        -- Nobody's: each stands alone.
        when e.actor_id is null then e.id::text
        when e.kind = 'log_added' then
            coalesce(e.data ->> 'status', '') || ':' || coalesce(e.data ->> 'playedStatus', '')
        when e.kind in ('list_game_added', 'list_game_removed') then e.subject_id
        when e.kind like 'message\_%' then e.data ->> 'threadId'
        when e.kind in ('award_picked', 'reveal_hyped') then e.data ->> 'eventSlug'
        else ''
    end as run_key
from public.activity_events e;
revoke all on public.activity_run_keys from anon, authenticated;

-- Everything in the run whose newest event is p_of, as it stood when its row
-- was drawn: anything since would make the row's count wrong.
create or replace function public.admin_activity_run_ids(
    p_of bigint,
    p_since timestamptz,
    p_game bigint,
    p_zone text,
    p_before bigint,
    p_limit int
)
returns table (id bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select e.id
    from public.activity_run_keys head
    join public.activity_run_keys e
        on e.actor_id = head.actor_id
        and e.kind = head.kind
        and (e.created_at at time zone p_zone)::date
            = (head.created_at at time zone p_zone)::date
        and e.run_key is not distinct from head.run_key
    where head.id = p_of
      and e.id <= p_of
      and (p_since is null or e.created_at >= p_since)
      and (p_game is null or e.game_id = p_game)
      and (p_before is null or e.id < p_before)
    order by e.id desc
    limit p_limit;
$$;
revoke execute on function public.admin_activity_run_ids(bigint, timestamptz, bigint, text, bigint, int)
    from anon, authenticated, public;

-- Newest first, by each run's newest event. sample_ids are its newest few.
create or replace function public.admin_activity_runs(
    p_since timestamptz,
    p_user uuid,
    p_game bigint,
    p_kinds text[],
    p_zone text,
    p_before bigint,
    p_limit int
)
returns table (
    latest_id bigint,
    events bigint,
    started_at timestamptz,
    sample_ids bigint[]
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with runs as (
        select (e.created_at at time zone p_zone)::date as day,
               e.actor_id, e.kind, e.run_key,
               max(e.id) as latest_id, min(e.id) as first_id,
               count(*) as events, min(e.created_at) as started_at
        from public.activity_run_keys e
        where (p_since is null or e.created_at >= p_since)
          and (p_user is null or e.actor_id = p_user)
          and (p_game is null or e.game_id = p_game)
          and (p_kinds is null or e.kind = any (p_kinds))
        group by 1, 2, 3, 4
        having p_before is null or max(e.id) < p_before
        order by max(e.id) desc
        limit p_limit
    )
    select r.latest_id, r.events, r.started_at,
           -- One alone is its own sample: nothing to look up.
           case when r.events = 1 then array[r.latest_id]
                else array(
                    select e.id from public.activity_run_keys e
                    where e.actor_id = r.actor_id
                      and e.id between r.first_id and r.latest_id
                      and e.kind = r.kind
                      and e.run_key is not distinct from r.run_key
                      and (e.created_at at time zone p_zone)::date = r.day
                      and (p_since is null or e.created_at >= p_since)
                      and (p_game is null or e.game_id = p_game)
                    order by e.id desc
                    limit 6) end
    from runs r
    order by r.latest_id desc;
$$;
revoke execute on function public.admin_activity_runs(timestamptz, uuid, bigint, text[], text, bigint, int)
    from anon, authenticated, public;
