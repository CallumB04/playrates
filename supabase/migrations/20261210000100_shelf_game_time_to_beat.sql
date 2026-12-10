-- A shelf can be sorted by how long its games take according to IGDB's
-- players, beside the time the member recorded themselves: the backlog has
-- no times of its own, and that is where "what's short" matters most.
--
-- The "with extras" time, without the library's three-submission rule: on
-- one person's shelf of a few dozen games every time helps, and the noise
-- caps set_games_time_to_beat applies still hold. Added at the end, which
-- create or replace allows, so nothing reading the view by name changes.

set search_path = pg_catalog, public;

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
    g.time_to_beat_normally as game_time_to_beat
from public.game_logs l
join public.games g on g.id = l.game_id
group by l.user_id, l.game_id, g.id;

revoke all on public.game_log_rollups from anon, authenticated;
