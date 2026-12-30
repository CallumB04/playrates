-- The admin's activity log: what it keeps, one evening of the same thing as
-- one run, and what's inside a run.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(24);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
select ('a' || n || '000000-0000-4000-8000-00000000000' || n)::uuid, 'a' || n || '@test.test',
       jsonb_build_object('username', 'activity_' || n), '{"provider":"email"}'
from generate_series(1, 2) n;
create temp table who on commit drop as
    select username::text as name, id from public.profiles where username::text like 'activity\_%';
insert into public.games (slug, title) select 'run-' || n, 'Run ' || n from generate_series(1, 9) n;
create temp table g on commit drop as
    select id, row_number() over (order by id) as n from public.games where slug like 'run-%';
delete from public.activity_events;

-- What the tables record.
insert into public.daily_chests (user_id, day, step, tokens)
select id, current_date, 1, 5 from who where name = 'activity_1';
insert into public.game_requests (user_id, title)
select id, 'Missing Game' from who where name = 'activity_1';
insert into public.blocks (blocker_id, blocked_id)
select a.id, b.id from who a, who b where a.name = 'activity_1' and b.name = 'activity_2';

insert into public.events (slug, kind, name, starts_at)
values ('test-awards', 'awards', 'Test Awards', now()), ('test-show', 'showcase', 'Test Show', now());
insert into public.award_shows (event_id, picks_close_at)
select id, now() + interval '1 day' from public.events where slug = 'test-awards';
insert into public.award_categories (event_id, slug, name)
select id, 'best', 'Best Game' from public.events where slug = 'test-awards';
insert into public.award_nominees (category_id, game_id, position)
select c.id, g.id, g.n from public.award_categories c, g where c.slug = 'best' and g.n <= 2
  and c.event_id = (select id from public.events where slug = 'test-awards');
insert into public.award_picks (user_id, category_id, nominee_id)
select w.id, n.category_id, n.id from who w, public.award_nominees n
where w.name = 'activity_1' and n.game_id = (select id from g where n = 1)
  and n.category_id in (select id from public.award_categories where slug = 'best');
update public.award_picks set nominee_id = nominee_id, updated_at = now()
where user_id = (select id from who where name = 'activity_1');
select is((select count(*)::int from public.activity_events where kind = 'award_picked'), 1,
    'saving the same award pick again is no news');
update public.award_picks set nominee_id = (
    select id from public.award_nominees where game_id = (select id from g where n = 2)
      and category_id = award_picks.category_id)
where user_id = (select id from who where name = 'activity_1');
select results_eq(
    $$select data ->> 'category', data ->> 'event', (data ->> 'changed')::boolean
      from activity_events where kind = 'award_picked' order by id$$,
    $$values ('Best Game', 'Test Awards', false), ('Best Game', 'Test Awards', true)$$,
    'an award pick is kept with its category, and so is a change of mind');

insert into public.showcase_events (event_id) select id from public.events where slug = 'test-show';
insert into public.showcase_reveals (event_id, game_id, tag)
select e.id, g.id, 'trailer' from public.events e, g where e.slug = 'test-show' and g.n = 1;
insert into public.showcase_hype (user_id, reveal_id)
select w.id, r.id from who w, public.showcase_reveals r
where w.name = 'activity_1' and r.game_id = (select id from g where n = 1);
select is((select data ->> 'event' from activity_events where kind = 'reveal_hyped'), 'Test Show',
    'hype on a reveal says which show');
select is((select (data ->> 'tokens')::int from activity_events where kind = 'chest_opened'), 5,
    'a chest says what it held');
select is((select data ->> 'title' from activity_events where kind = 'game_requested'), 'Missing Game',
    'a game asked for is named');
select is((select subject_username::text from admin_activity_feed where kind = 'member_blocked'), 'activity_2',
    'a block names who was blocked');

-- Once inside the window.
create temp table me on commit drop as select id from who where name = 'activity_1';
select ok(record_activity_once((select id from me), 'pick_used', null, '{}', '1 hour'), 'the first use is kept');
select ok(not record_activity_once((select id from me), 'pick_used', null, '{}', '1 hour'), 'the same again is not');
update activity_events set created_at = now() - interval '2 hours' where kind = 'pick_used';
select ok(record_activity_once((select id from me), 'pick_used', null, '{}', '1 hour'), 'until the window has passed');
select ok(record_activity_once((select id from me), 'wrapped_opened', '1', '{"year": 2026}', '1 hour'), 'something else is kept');
insert into public.activity_events (actor_id, kind, subject_id, data)
select id, 'wrapped_opened', id::text, '{"year": 2026}' from me, generate_series(1, 2);
insert into public.activity_events (actor_id, kind, subject_id, data)
select w.id, 'wrapped_opened', me.id::text, '{"year": 2026}' from me, who w where w.name = 'activity_2';
select results_eq($$select wrapped_opened_own(2026)$$, $$select id from me$$,
    'opening your own Wrapped counts once, and opening someone else''s doesn''t');

-- Runs.
delete from public.activity_events;
insert into public.activity_events (actor_id, kind, game_id, data, created_at)
select me.id, 'log_added', g.id, '{"status": "played", "playedStatus": "finished"}',
       timestamptz '2020-06-01 20:00+00' + g.n * interval '1 minute'
from me, g where g.n <= 7 order by g.n;
insert into public.activity_events (actor_id, kind, game_id, data, created_at)
select me.id, 'log_added', g.id, '{"status": "wishlist"}', timestamptz '2020-06-01 20:30+00'
from me, g where g.n = 8;
-- 23:30 in London's summer is still the 1st there and in UTC; 23:30 UTC isn't.
insert into public.activity_events (actor_id, kind, game_id, data, created_at)
select me.id, 'log_added', g.id, '{"status": "played", "playedStatus": "finished"}', timestamptz '2020-06-01 23:30+00'
from me, g where g.n = 9;
insert into public.activity_events (actor_id, kind, data, created_at)
values (null, 'account_deleted', '{}', '2020-06-01 23:40+00'), (null, 'account_deleted', '{}', '2020-06-01 23:41+00');

select results_eq(
    $$select events::int from admin_activity_runs(null, null, null, null, 'Europe/London', null, 50)$$,
    array[1, 1, 1, 1, 7],
    'the same thing on one day is one run; a wishlisted game, another day and nobody''s stand apart');
select results_eq(
    $$select events::int from admin_activity_runs(null, null, null, null, 'UTC', null, 50)$$,
    array[1, 1, 8, 1],
    'a day is the reader''s own');
select is((select array_length(sample_ids, 1) from admin_activity_runs(null, null, null, null, 'Europe/London', null, 50)
    where events = 7), 6, 'a run brings its newest few');
select is((select started_at from admin_activity_runs(null, null, null, null, 'Europe/London', null, 50)
    where events = 7), timestamptz '2020-06-01 20:01+00', 'and says when it began');
select results_eq(
    $$select events::int from admin_activity_runs(null, null, null, null, 'Europe/London',
        (select max(id) from activity_events where data ->> 'status' = 'wishlist'), 50)$$,
    array[7], 'the next page picks up where the last run ended');
select is((select count(*)::int from admin_activity_runs(null, null, null, array['account_deleted'], 'UTC', null, 50)), 2,
    'narrowed to a kind');

create temp table head on commit drop as
    select latest_id as id from admin_activity_runs(null, null, null, null, 'Europe/London', null, 50) where events = 7;
select is((select count(*)::int from admin_activity_run_ids((select id from head), null, null, 'Europe/London', null, 50)), 7,
    'opening a run gives all of it');
select is((select count(*)::int from admin_activity_run_ids((select id from head), null, null, 'Europe/London',
    (select id from head), 3)), 3, 'a page at a time');
insert into public.activity_events (actor_id, kind, game_id, data, created_at)
select me.id, 'log_added', g.id, '{"status": "played", "playedStatus": "finished"}', timestamptz '2020-06-01 20:50+00'
from me, g where g.n = 8;
select is((select count(*)::int from admin_activity_run_ids((select id from head), null, null, 'Europe/London', null, 50)), 7,
    'and nothing since its row was drawn');

select ok(not has_function_privilege('authenticated', 'public.admin_activity_runs(timestamptz, uuid, bigint, text[], text, bigint, int)', 'execute'),
    'a member can''t read the runs');
select ok(not has_function_privilege('anon', 'public.admin_activity_run_ids(bigint, timestamptz, bigint, text, bigint, int)', 'execute'),
    'nor a visitor what''s in one');
select ok(not has_function_privilege('authenticated', 'public.record_activity_once(uuid, text, text, jsonb, interval)', 'execute'),
    'nor can a member write to the log');
select ok(not has_table_privilege('authenticated', 'public.admin_activity_feed', 'select'), 'nor read it');

select * from finish();
rollback;
