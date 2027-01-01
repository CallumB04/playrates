-- Sorting by time to beat goes by the main story: how long a game takes to
-- finish, not how long with its extras. A game with no main story time goes
-- by the one with extras, so it isn't lost from the order.
--
-- Beside time_to_beat_sort and game_time_to_beat rather than in place of
-- them, which the code already deployed still sorts by.

set search_path = pg_catalog, public;

-- For the library: kept, as time_to_beat_sort is, once three people agree.
alter table public.games
    add column if not exists time_to_beat_main_sort integer;

/* As before, and the main story figure with it. Not for a game whose time
   with extras was past the cap: it's endless, and the hour someone rushed it
   in would put it at the top of "shortest". */
create or replace function public.set_games_time_to_beat(p_rows jsonb)
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_changed int;
begin
    perform set_config('playrates.quiet_update', 'on', true);
    update public.games g
    set time_to_beat_hastily = c.hastily,
        time_to_beat_normally = c.normally,
        time_to_beat_completely = c.completely,
        time_to_beat_count = c.count,
        time_to_beat_sort = case when c.count >= 3 then c.normally end,
        time_to_beat_main_sort = case when c.count >= 3 and not c.endless
            then coalesce(c.hastily, c.normally) end
    from (
        select
            game.id,
            case when o.out and r.hastily between 1 and 200 * 3600
                then r.hastily end as hastily,
            case when o.out and r.normally between 1 and 200 * 3600
                then r.normally end as normally,
            case when o.out and r.completely between 1 and 500 * 3600
                then r.completely end as completely,
            case when o.out then r.count end as count,
            coalesce(r.normally, 0) > 200 * 3600 as endless
        from jsonb_to_recordset(p_rows) as r (
            igdb_id bigint,
            hastily int,
            normally int,
            completely int,
            count int
        )
        join public.games game on game.igdb_id = r.igdb_id
        cross join lateral (
            select game.release_date is not null
               and game.release_date <= current_date as out
        ) o
    ) c
    where g.id = c.id
      and (g.time_to_beat_hastily, g.time_to_beat_normally,
           g.time_to_beat_completely, g.time_to_beat_count,
           g.time_to_beat_main_sort)
          is distinct from (c.hastily, c.normally, c.completely, c.count,
              case when c.count >= 3 and not c.endless
                  then coalesce(c.hastily, c.normally) end);
    get diagnostics v_changed = row_count;
    perform set_config('playrates.quiet_update', 'off', true);
    return v_changed;
end;
$$;

revoke execute on function public.set_games_time_to_beat(jsonb)
    from anon, authenticated, public;

/* Only games with a time with extras. One without may have had it thrown out
   as endless, which the row no longer says, so those wait for the daily
   job, which reads IGDB's own figures. */
do $$
begin
    perform set_config('playrates.quiet_update', 'on', true);
    update public.games
    set time_to_beat_main_sort =
        coalesce(time_to_beat_hastily, time_to_beat_normally)
    where time_to_beat_sort is not null;
    perform set_config('playrates.quiet_update', 'off', true);
end;
$$;

create index if not exists games_main_story_shortest_idx on public.games
    (time_to_beat_main_sort asc, id)
    include (has_sexual_content, genre_slugs, platform_slugs)
    where time_to_beat_main_sort is not null;

create index if not exists games_main_story_longest_idx on public.games
    (time_to_beat_main_sort desc, id)
    include (has_sexual_content, genre_slugs, platform_slugs)
    where time_to_beat_main_sort is not null;

-- For a shelf: every time helps among a few dozen games, so no rule of
-- three. Added at the end, which create or replace allows.
create or replace view public.game_log_rollups
with (security_invoker = true) as
select
    l.user_id,
    l.game_id,
    count(*)::int as log_count,
    max(l.id) as latest_log_id,
    array_agg(distinct l.status) as statuses,
    coalesce(
        array_agg(distinct coalesce(l.played_status, 'none'))
            filter (where l.status = 'played'),
        '{}'
    ) as played_endings,
    avg(l.rating) as rating,
    sum(l.hours_played) as hours_played,
    max(l.completion) as completion,
    max(l.last_played) as last_played,
    max(l.updated_at) as updated_at,
    g.title as game_title,
    g.avg_rating as game_avg_rating,
    g.critic_score as game_critic_score,
    g.release_date as game_release_date,
    min(l.hours_to_beat) as hours_to_beat,
    min(l.created_at) as first_added_at,
    max(
        case l.played_status
            when 'mastered' then 4
            when 'finished' then 3
            when 'shelved' then 2
            when 'retired' then 1
            else 0
        end
    ) filter (where l.status = 'played') as ending_rank,
    max(l.hype) filter (where l.status = 'backlog') as hype,
    g.time_to_beat_normally as game_time_to_beat,
    coalesce(g.time_to_beat_hastily, g.time_to_beat_normally)
        as game_main_story_time
from public.game_logs l
join public.games g on g.id = l.game_id
group by l.user_id, l.game_id, g.id;

revoke all on public.game_log_rollups from anon, authenticated;
