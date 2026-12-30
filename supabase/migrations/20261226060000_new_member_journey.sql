-- The way in for new members, as a line: how many got past each step, and of
-- those, who did it, who skipped it and who had nothing to do there. Only
-- adds to what admin_welcome answers with, so the page it's live for still
-- reads it.

set search_path = pg_catalog, public;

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

revoke execute on function public.admin_welcome(date, date)
    from anon, authenticated, public;
