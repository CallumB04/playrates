-- The admin's figures for the new onboarding: what people say brings them
-- here, how far each route takes them, and whether it worked. The old
-- welcome's figures stay as they were, and nobody is in both.

set search_path = pg_catalog, public;

-- Who joined between two days (inclusive, UTC) and got the new onboarding.
-- Everyone who joined since it began, answered or not, unless a tab from
-- before took them through the old welcome; and whoever joined just before
-- and met it within a day.
create or replace function public.onboarding_cohort(p_from date, p_to date)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select p.id
    from public.profiles p
    left join public.onboardings o on o.user_id = p.id
    cross join (select min(started_at) as at from public.onboardings) since
    where (p.created_at at time zone 'utc')::date between p_from and p_to
      and case when o.user_id is not null
               then p.created_at >= since.at or o.started_at < p.created_at + interval '1 day'
               else p.created_at >= since.at and not exists (
                   select 1 from public.welcome_events w
                   where w.user_id = p.id
                     and w.step in ('you', 'privacy', 'games', 'rate', 'tour', 'done')) end;
$$;

-- Places on the way: 0 joined, 1 confirmed their email, 2 has a username,
-- 3 the question, 4 and 5 their route's own two steps, 6 make it yours, 7 who
-- can see it, 8 finished. Someone's place is the furthest they reached.
create or replace function public.admin_onboarding(p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with own_steps (aim, step, n) as (
        values ('played', 'played', 4), ('played', 'played_rate', 5),
               ('around', 'played', 4), ('around', 'played_rate', 5),
               ('backlog', 'backlog', 4), ('backlog', 'spin', 5),
               ('new', 'genres', 4), ('new', 'wishlist', 5)
    ),
    route_steps as (
        select * from own_steps
        union all
        select a.aim, s.step, s.n
        from unnest(array['played', 'backlog', 'new', 'around']) a (aim)
        cross join (values ('question', 3), ('look', 6), ('visibility', 7), ('finish', 8)) s (step, n)
    ),
    people as (
        select p.id, p.created_at,
               (p.created_at at time zone 'utc')::date as joined_on,
               o.aim, o.first_aim, o.step, o.genres, o.device,
               o.started_at, o.finished_at,
               o.finished_at is not null or p.onboarded_at is not null as finished,
               case when o.user_id is not null then 3
                    when u.email_confirmed_at is null then 0
                    when p.username_chosen_at is null then 1
                    else 2 end as least
        from public.onboarding_cohort(p_from, p_to) c
        join public.profiles p on p.id = c.user_id
        join auth.users u on u.id = p.id
        left join public.onboardings o on o.user_id = p.id
    ),
    -- The place comes from what's saved with the account first, as a step
    -- that failed to send is lost.
    members as (
        select m.*,
               case when m.finished then 8
                    else greatest(m.least,
                                  case when m.aim is not null then 4 end,
                                  (select r.n from route_steps r where r.aim = m.aim and r.step = m.step),
                                  (select max(coalesce(r.n, 3))
                                   from public.welcome_events w
                                   left join route_steps r on r.aim = m.aim and r.step = w.step
                                   where w.user_id = m.id
                                     and (r.n is not null or w.step = 'question')
                                     -- A new answer starts the way over.
                                     and (m.aim is not distinct from m.first_aim
                                          or w.id > (select max(q.id) from public.welcome_events q
                                                     where q.user_id = m.id and q.step = 'question'
                                                       and q.action = 'next')))) end as place,
               m.created_at + interval '1 day' <= now() as day_due,
               -- From the event log, which keeps a log that was later removed.
               (select count(distinct a.game_id)
                from public.activity_events a
                where a.actor_id = m.id and a.kind = 'log_added'
                  and a.created_at < m.created_at + interval '1 day') as day_games,
               m.joined_on + 7 < t.d as week_due,
               m.joined_on + 30 < t.d as month_due,
               (select max(d.day) from public.user_active_days d where d.user_id = m.id) as last_seen
        from people m
        cross join (select (now() at time zone 'utc')::date as d) t
    ),
    -- What each last did about a step: gone back to, it's the later answer.
    presses as (
        select distinct on (w.user_id, w.step) w.user_id, w.step, w.action
        from public.welcome_events w
        join members m on m.id = w.user_id
        where w.action in ('next', 'skip', 'pass')
        order by w.user_id, w.step, w.id desc
    ),
    -- Who got past what. Everyone's line has only what every route shares,
    -- where the first games are a route's own step.
    line as (
        select 'everyone' as route, s.n, s.stage, m.id,
               m.place >= case when s.stage = 'games' and m.aim = 'new' then 6 else s.needs end as past,
               case when s.stage <> 'games' then s.stage
                    when m.aim = 'new' then 'wishlist'
                    when m.aim = 'backlog' then 'backlog'
                    else 'played' end as step
        from members m
        cross join (values (0, 'joined', 0), (1, 'confirmed', 1), (2, 'username', 2),
                           (3, 'question', 4), (4, 'games', 5), (5, 'look', 7),
                           (6, 'finish', 8)) s (n, stage, needs)
        union all
        select m.aim, r.n, r.step, m.id,
               case when r.step = 'finish' then m.place = 8 else m.place > r.n end,
               r.step
        from members m
        join route_steps r on r.aim = m.aim
    ),
    points as (
        select l.route, l.n, l.stage,
               count(*) filter (where l.past) as passed,
               count(*) filter (where l.past and a.action = 'skip') as skipped,
               count(*) filter (where l.past and a.action = 'pass') as nothing_to_ask
        from line l
        left join presses a on a.user_id = l.id and a.step = l.step
        group by l.route, l.n, l.stage
    ),
    results as (
        select case when grouping(aim) = 1 then 'everyone' else coalesce(aim, 'none') end as answer,
               count(*) as joined,
               count(*) filter (where finished) as finished,
               count(*) filter (where day_due) as day_due,
               coalesce(sum(day_games) filter (where day_due), 0) as day_games,
               count(*) filter (where day_due and day_games >= 3) as day_three,
               count(*) filter (where week_due) as week_due,
               count(*) filter (where week_due and last_seen >= joined_on + 7) as back_week,
               count(*) filter (where month_due) as month_due,
               count(*) filter (where month_due and last_seen >= joined_on + 30) as back_month
        from members
        group by grouping sets ((), (aim))
    ),
    imports as (
        select w.detail as kind, w.user_id, bool_or(w.action = 'next') as finished
        from public.welcome_events w
        join members m on m.id = w.user_id
        where w.step = 'import' and w.detail is not null
        group by w.detail, w.user_id
    )
    select jsonb_build_object(
        'since', (select min(started_at) from public.onboardings),
        'changed', (select count(*) from members where aim <> first_aim),
        'typical_seconds', (
            select round(percentile_cont(0.5) within group (
                order by extract(epoch from finished_at - started_at)))
            from members where finished_at is not null),
        'results', (select jsonb_agg(to_jsonb(r)) from results r),
        'journeys', (
            select coalesce(jsonb_object_agg(j.route, j.steps), '{}')
            from (
                select route, jsonb_agg(jsonb_build_object(
                    'step', stage, 'passed', passed, 'skipped', skipped,
                    'nothing_to_ask', nothing_to_ask) order by n) as steps
                from points group by route
            ) j),
        'genres', (
            select coalesce(jsonb_agg(jsonb_build_object('genre', g.genre, 'people', g.people)
                                      order by g.people desc, g.genre), '[]')
            from (select genre, count(*) as people
                  from members, unnest(genres) genre
                  where aim = 'new' group by genre) g),
        'imports', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'kind', i.kind, 'started', i.started, 'finished', i.finished) order by i.kind desc), '[]')
            from (select kind, count(*) as started, count(*) filter (where finished) as finished
                  from imports group by kind) i),
        'devices', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'device', d.device, 'joined', d.joined, 'finished', d.finished) order by d.device desc), '[]')
            from (select device, count(*) as joined, count(*) filter (where finished) as finished
                  from members where device is not null group by device) d));
$$;

-- Where each of a page of members is, whichever way in they had, with what
-- they answered. Beside admin_welcome_steps, which the API before this calls.
create or replace function public.admin_onboarding_steps(p_users uuid[])
returns table (user_id uuid, step text, aim text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select s.user_id,
           case when s.step = 'done' or o.finished_at is not null then 'done'
                else coalesce(o.step, s.step) end,
           o.aim
    from public.admin_welcome_steps(p_users) s
    left join public.onboardings o on o.user_id = s.user_id;
$$;

-- One member's path, as before, with their answer and which import it was.
create or replace function public.admin_welcome_path(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select jsonb_build_object(
        'joined_at', p.created_at,
        'confirmed_at', u.email_confirmed_at,
        'username_at', p.username_chosen_at,
        'finished_at', p.onboarded_at,
        'aim', o.aim,
        'first_aim', o.first_aim,
        'aim_at', o.aim_at,
        'first_log_at', (
            select min(a.created_at) from public.activity_events a
            where a.actor_id = p.id and a.kind = 'log_added'),
        'events', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'step', w.step, 'action', w.action, 'detail', w.detail,
                'at', w.created_at) order by w.id), '[]')
            from (select * from public.welcome_events
                  where user_id = p.id order by id limit 200) w),
        'errors', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'message', e.message, 'path', e.path, 'at', e.created_at) order by e.created_at), '[]')
            from (
                select message, path, created_at from (
                    select message, path, created_at from public.client_errors where user_id = p.id
                    union all
                    select message, path, created_at from public.server_errors where user_id = p.id
                ) both_kinds
                where created_at >= p.created_at
                  and (p.onboarded_at is null or created_at <= p.onboarded_at + interval '5 minutes')
                order by created_at limit 20
            ) e))
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.onboardings o on o.user_id = p.id
    where p.id = p_user
      and (o.user_id is not null
           or exists (select 1 from public.welcome_events w where w.user_id = p.id)
           or p.created_at >= (select min(created_at) from public.welcome_events));
$$;

-- The old welcome's figures, for the people who had it and no one else.
create or replace function public.admin_welcome(p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with since as (
        select min(created_at) as at from public.welcome_events
        where step in ('you', 'privacy', 'games', 'rate', 'tour', 'done')
    ),
    order_of as (
        select * from unnest(
            array['joined', 'confirmed', 'username', 'you', 'privacy', 'games', 'rate', 'tour', 'done']
        ) with ordinality as s (step, n)
    ),
    members as (
        select p.id, p.username, p.avatar_url, p.accent, p.created_at,
               coalesce(e.imported, false) as imported,
               -- A tab from before steps were kept finishes without any.
               case when p.onboarded_at is not null and not coalesce(e.imported, false)
                         -- Left the old welcome, and finished the new one since.
                         and not exists (select 1 from public.onboardings n where n.user_id = p.id) then 8
                    when e.furthest is not null then e.furthest
                    when u.email_confirmed_at is null then 0
                    when p.username_chosen_at is null then 1
                    else 2 end as level,
               exists (
                   -- From the event log, which keeps a log later removed.
                   select 1 from public.activity_events a
                   where a.actor_id = p.id and a.kind = 'log_added'
               ) as logged
        from public.profiles p
        join auth.users u on u.id = p.id
        cross join since
        left join lateral (
            select max(o.n - 1)::int as furthest,
                   bool_or(w.action = 'import') as imported
            from public.welcome_events w
            join order_of o on o.step = w.step
            where w.user_id = p.id
        ) e on true
        where (p.created_at at time zone 'utc')::date between p_from and p_to
          and p.created_at >= since.at
          and p.id not in (select c.user_id from public.onboarding_cohort(p_from, p_to) c)
    ),
    -- What each person last did about a step: gone back to, it's the later
    -- answer that counts.
    answers as (
        select distinct on (w.user_id, w.step) w.user_id, w.step, w.action
        from public.welcome_events w
        join members m on m.id = w.user_id
        where w.action <> 'open'
        order by w.user_id, w.step, w.id desc
    ),
    stopped as (
        select * from members where level < 8 and not imported
    ),
    -- Who got past each step. Leaving for the import is a way through all
    -- the rest of them. The first three are past once they're reached, and
    -- the last is a game logged, not just the end of the welcome.
    past as (
        select o.step, m.id,
               m.imported and m.level <= o.n - 1 and o.n > 3 as by_import,
               a.action
        from order_of o
        join members m on case
            when o.step = 'done' then (m.imported or m.level = 8) and m.logged
            when o.n <= 3 then m.level >= o.n - 1
            else m.imported or m.level > o.n - 1 end
        left join answers a on a.user_id = m.id and a.step = o.step
    )
    select jsonb_build_object(
        'since', (select at from since),
        'joined', (select count(*) from members),
        'imported', (select count(*) from members where imported),
        'logged', (select count(*) from members where logged),
        -- Logged one, but never finished the welcome.
        'logged_early', (select count(*) from members where logged and level < 8 and not imported),
        'steps', (
            select jsonb_agg(jsonb_build_object(
                'step', o.step,
                'reached', (select count(*) from members m where m.level >= o.n - 1),
                'skipped', (select count(*) from answers a where a.step = o.step and a.action = 'skip'),
                'stopped', (select count(*) from stopped s where s.level = o.n - 1),
                'passed', (select count(*) from past p where p.step = o.step),
                'passed_skipping', (select count(*) from past p
                                    where p.step = o.step and not p.by_import and p.action = 'skip'),
                'nothing_to_ask', (select count(*) from past p
                                   where p.step = o.step and not p.by_import and p.action = 'pass'),
                'by_import', (select count(*) from past p where p.step = o.step and p.by_import)
            ) order by o.n)
            from order_of o),
        'stuck', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'id', s.id, 'username', s.username, 'avatar_url', s.avatar_url,
                'accent', s.accent, 'step', o.step, 'joined_at', s.created_at
            ) order by s.created_at desc), '[]')
            from (select * from stopped order by created_at desc limit 8) s
            join order_of o on o.n - 1 = s.level));
$$;

revoke execute on function
    public.onboarding_cohort(date, date),
    public.admin_onboarding(date, date),
    public.admin_onboarding_steps(uuid[]),
    public.admin_welcome_path(uuid),
    public.admin_welcome(date, date)
    from anon, authenticated, public;
