-- Two more things a task can ask for that the XP ledger has no row for:
-- reacting to someone else's review, post, list or Gaming 25 (react), and
-- starting a game (start). Everything count_task_sources gave before it
-- still gives.

set search_path = pg_catalog, public;

create or replace function public.count_task_sources(
    p_user uuid, p_from timestamptz, p_to timestamptz
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select public.count_xp_sources(p_user, p_from, p_to)
        || jsonb_strip_nulls(jsonb_build_object(
            'log', (
                select nullif(count(distinct l.game_id), 0)
                from public.game_logs l
                where l.user_id = p_user
                  and l.status in ('played', 'playing')
                  and l.updated_at >= p_from and l.updated_at < p_to),
            'ending', (
                select nullif(count(distinct a.game_id), 0)
                from public.activity_events a
                where a.actor_id = p_user
                  and a.kind = 'log_updated'
                  and a.created_at >= p_from and a.created_at < p_to
                  and a.data -> 'from' ->> 'status' = 'played'
                  and a.data -> 'from' ->> 'playedStatus' is null
                  and a.data -> 'to' ->> 'playedStatus' is not null),
            'list_add', (
                select nullif(count(*), 0)
                from public.game_lists gl
                join public.game_list_items i on i.list_id = gl.id
                where gl.user_id = p_user
                  and i.added_at >= p_from and i.added_at < p_to),
            'start', (
                select nullif(count(distinct a.game_id), 0)
                from public.activity_events a
                where a.actor_id = p_user
                  and a.kind in ('log_added', 'log_updated')
                  and a.created_at >= p_from and a.created_at < p_to
                  and coalesce(a.data ->> 'status', a.data -> 'to' ->> 'status') = 'playing'
                  and a.data -> 'from' ->> 'status' is distinct from 'playing'),
            -- One for each thing reacted to, however many reactions it got,
            -- and none for the member's own.
            'react', nullif(
                (select count(distinct v.review_id)
                 from public.review_votes v
                 join public.reviews r on r.id = v.review_id
                 where v.user_id = p_user and r.user_id <> p_user
                   and v.created_at >= p_from and v.created_at < p_to)
                + (select count(distinct v.message_id)
                   from public.community_message_votes v
                   join public.community_messages m on m.id = v.message_id
                   where v.user_id = p_user and m.author_id is distinct from p_user
                     and v.created_at >= p_from and v.created_at < p_to)
                + (select count(distinct v.list_id)
                   from public.game_list_votes v
                   join public.game_lists gl on gl.id = v.list_id
                   where v.user_id = p_user and gl.user_id <> p_user
                     and v.created_at >= p_from and v.created_at < p_to)
                + (select count(*)
                   from public.gaming_25_loves v
                   where v.user_id = p_user and v.owner_id <> p_user
                     and v.created_at >= p_from and v.created_at < p_to), 0)));
$$;

revoke execute on function public.count_task_sources(uuid, timestamptz, timestamptz)
    from anon, authenticated, public;
