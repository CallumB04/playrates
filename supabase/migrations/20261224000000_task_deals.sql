-- Tasks that fit the member they're dealt to.
--
-- What suits someone (games left to rate, something on the go to finish)
-- changes as they do it, so a period's tasks can't be worked out again each
-- visit as they were: they're dealt once and kept. Three of the new tasks
-- count things the XP ledger has no row for.

set search_path = pg_catalog, public;

create table public.task_deals (
    user_id uuid not null references public.profiles (id) on delete cascade,
    -- The period's key, as periodsFor writes it: w2027-01, m2027-01.
    period text not null,
    -- In slot order, as dealt: a swap is in task_swaps.
    quests text[] not null,
    dealt_at timestamptz not null default now(),
    primary key (user_id, period)
);
alter table public.task_deals enable row level security;
revoke all on public.task_deals from anon, authenticated;

-- A week or month that began before this keeps its old tasks.
insert into public.admin_settings (key, value)
values ('new_tasks_from', to_jsonb(now()))
on conflict (key) do nothing;

-- The ledger's counts, with three beside them: games played or being played
-- whose log was added or changed (log), games marked only as played that now
-- say how it went (ending), and games added to lists (list_add).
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
                  and i.added_at >= p_from and i.added_at < p_to)));
$$;

-- What decides which tasks suit a member, read as a set is dealt.
create or replace function public.task_facts(p_user uuid)
returns table (
    unrated int, rated int, unsaid int, playing int, mastered boolean,
    shared boolean, friends int, joined_at timestamptz, new_from timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with games as (
        select game_id,
               bool_or(status in ('played', 'playing')) as played,
               bool_or(rating is not null) as rated,
               bool_or(status = 'played' and played_status is null)
                   and not bool_or(played_status is not null) as unsaid,
               bool_or(status = 'playing') as playing,
               bool_or(played_status = 'mastered') as mastered
        from public.game_logs
        where user_id = p_user
        group by game_id
    ),
    counts as (
        select count(*) filter (where played and not rated)::int as unrated,
               count(*) filter (where rated)::int as rated,
               count(*) filter (where unsaid)::int as unsaid,
               count(*) filter (where playing)::int as playing,
               coalesce(bool_or(mastered), false) as mastered
        from games
    )
    select c.unrated, c.rated, c.unsaid, c.playing, c.mastered,
           exists (select 1 from public.reviews where user_id = p_user)
               or exists (select 1 from public.community_messages
                          where author_id = p_user and deleted_at is null)
               or exists (select 1 from public.game_lists where user_id = p_user),
           (select count(*)::int from public.friendships f
            where f.status = 'accepted' and p_user in (f.user_a_id, f.user_b_id)),
           p.created_at,
           (select (value #>> '{}')::timestamptz from public.admin_settings
            where key = 'new_tasks_from')
    from public.profiles p cross join counts c
    where p.id = p_user;
$$;

-- nudge_candidates, with the tasks each member was dealt in place of the
-- habits they used to be worked out from. The old one stays for the API
-- that's still running as this is applied.
create or replace function public.nudge_members(
    p_since timestamptz, p_now timestamptz default now()
)
returns table (
    user_id uuid, timezone text, weeks date[], shields date[], spare int,
    week_counts jsonb, month_counts jsonb, deals jsonb, swaps jsonb
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with bounds as (
        select p.id, z.zone,
               date_trunc('week', p_now at time zone z.zone) at time zone z.zone as week_start,
               date_trunc('month', p_now at time zone z.zone) at time zone z.zone as month_start
        from public.profiles p
        cross join lateral (select coalesce(nullif(p.timezone, ''), 'UTC') as zone) z
        where p.last_seen_at >= p_since
    )
    select
        b.id,
        b.zone,
        array(
            select distinct date_trunc('week', e.created_at at time zone b.zone)::date
            from public.xp_events e
            join public.xp_rules r on r.source = e.source and r.active
            where e.user_id = b.id and not e.data ? 'revoked'),
        array(select s.week from public.streak_shields_used s where s.user_id = b.id),
        coalesce((select i.quantity from public.user_items i
                  where i.user_id = b.id and i.item = 'streak_shield'), 0),
        public.count_task_sources(b.id, b.week_start, p_now),
        public.count_task_sources(b.id, b.month_start, p_now),
        -- This week's and month's, whichever was dealt: older ones are
        -- passed over by their key.
        (select coalesce(jsonb_object_agg(d.period, d.quests), '{}')
         from public.task_deals d
         where d.user_id = b.id
           and d.dealt_at >= least(b.week_start, b.month_start)),
        (select coalesce(jsonb_agg(jsonb_build_object(
                    'period', t.period, 'slot', t.slot, 'quest', t.quest)), '[]')
         from public.task_swaps t
         where t.user_id = b.id and t.swapped_at >= b.week_start)
    from bounds b;
$$;

revoke execute on function
    public.count_task_sources(uuid, timestamptz, timestamptz),
    public.task_facts(uuid),
    public.nudge_members(timestamptz, timestamptz)
    from anon, authenticated, public;
