-- Where new members stop. Plenty sign up, start the welcome and never log a
-- game; nothing said which step lost them. Each step opened, and what was
-- pressed to leave it, is kept here: never anything typed.

set search_path = pg_catalog, public;

create table public.welcome_events (
    id bigint generated always as identity primary key,
    -- Goes with the account.
    user_id uuid not null references public.profiles (id) on delete cascade,
    step text not null,
    action text not null,
    created_at timestamptz not null default now(),
    constraint welcome_events_step
        check (step in ('you', 'privacy', 'games', 'rate', 'tour', 'done')),
    -- pass is a step with nothing to ask; import leaves for the Steam import.
    constraint welcome_events_action
        check (action in ('open', 'next', 'skip', 'pass', 'import'))
);
create index welcome_events_user_idx on public.welcome_events (user_id, id);
create index welcome_events_recent_idx on public.welcome_events (created_at);

alter table public.welcome_events enable row level security;
revoke all on public.welcome_events from anon, authenticated;

-- How far each person who joined between two days (inclusive, UTC) got.
-- Only those who joined since steps were first kept: anyone earlier would
-- read as having stopped at the start.
--
-- Levels: 0 signed up, 1 confirmed their email, 2 has a username, then the
-- welcome's six steps, 3 (you) to 8 (done). Off to the Steam import is a way
-- through rather than a stop, so it's counted apart.
create or replace function public.admin_welcome(p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with since as (
        select min(created_at) as at from public.welcome_events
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
               case when p.onboarded_at is not null and not coalesce(e.imported, false) then 8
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
    ),
    -- What each person last did about a step: gone back to, it's the later
    -- answer that counts.
    answers as (
        select distinct on (w.user_id, w.step) w.step, w.action
        from public.welcome_events w
        join members m on m.id = w.user_id
        where w.action <> 'open'
        order by w.user_id, w.step, w.id desc
    ),
    stopped as (
        select * from members where level < 8 and not imported
    )
    select jsonb_build_object(
        'since', (select at from since),
        'joined', (select count(*) from members),
        'imported', (select count(*) from members where imported),
        'logged', (select count(*) from members where logged),
        'steps', (
            select jsonb_agg(jsonb_build_object(
                'step', o.step,
                'reached', (select count(*) from members m where m.level >= o.n - 1),
                'skipped', (select count(*) from answers a where a.step = o.step and a.action = 'skip'),
                'stopped', (select count(*) from stopped s where s.level = o.n - 1)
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

revoke execute on function public.admin_welcome(date, date)
    from anon, authenticated, public;

-- One member's way through it, in order, with anything that broke on them
-- meanwhile. Null for someone who joined before steps were kept.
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
        'first_log_at', (
            select min(a.created_at) from public.activity_events a
            where a.actor_id = p.id and a.kind = 'log_added'),
        'events', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'step', w.step, 'action', w.action, 'at', w.created_at) order by w.id), '[]')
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
    where p.id = p_user
      and (exists (select 1 from public.welcome_events w where w.user_id = p.id)
           or p.created_at >= (select min(created_at) from public.welcome_events));
$$;

revoke execute on function public.admin_welcome_path(uuid)
    from anon, authenticated, public;

create or replace function public.prune_old_rows(p_batch int default 5000)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    errors int;
    browser int;
    events int;
    emails int;
    notices int;
    chests int;
    welcomes int;
begin
    -- Errors are for fixing what broke lately; three months is plenty.
    delete from public.server_errors
    where id in (
        select id from public.server_errors
        where created_at < now() - interval '90 days'
        limit p_batch
    );
    get diagnostics errors = row_count;

    delete from public.client_errors
    where id in (
        select id from public.client_errors
        where created_at < now() - interval '90 days'
        limit p_batch
    );
    get diagnostics browser = row_count;

    -- The admin's game feed looks back months, not years.
    delete from public.game_events
    where id in (
        select id from public.game_events
        where created_at < now() - interval '2 years'
        limit p_batch
    );
    get diagnostics events = row_count;

    -- Names and addresses, so no longer than the Emails page looks back.
    delete from public.email_messages
    where id in (
        select id from public.email_messages
        where sent_at < now() - interval '30 days'
        limit p_batch
    );
    get diagnostics emails = row_count;

    -- Read or cleared, and two months old. Anything unread stays, a friend
    -- request waiting on an answer included.
    delete from public.notifications
    where id in (
        select id from public.notifications
        where created_at < now() - interval '60 days'
          and (read_at is not null or archived_at is not null)
        limit p_batch
    );
    get diagnostics notices = row_count;

    -- A chest that old can't count towards a run; the ledger keeps its pay.
    delete from public.daily_chests
    where (user_id, day) in (
        select user_id, day from public.daily_chests
        where day < current_date - 60
        limit p_batch
    );
    get diagnostics chests = row_count;

    -- The admin looks back a year at most.
    delete from public.welcome_events
    where id in (
        select id from public.welcome_events
        where created_at < now() - interval '400 days'
        limit p_batch
    );
    get diagnostics welcomes = row_count;

    return jsonb_build_object(
        'serverErrors', errors,
        'clientErrors', browser,
        'gameEvents', events,
        'emailMessages', emails,
        'notifications', notices,
        'dailyChests', chests,
        'welcomeEvents', welcomes
    );
end;
$$;

revoke execute on function public.prune_old_rows(int)
    from anon, authenticated, public;
