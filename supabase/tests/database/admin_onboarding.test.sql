-- The new onboarding's figures: everyone counted once, by their answer, how
-- far each route took them and who came back, apart from the old welcome.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(25);

delete from public.welcome_events;
delete from public.onboardings;
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
select ('f' || n || '000000-0000-4000-8000-00000000000' || n)::uuid, 'f' || n || '@test.test',
       jsonb_build_object('username', 'aboard_' || n), '{"provider":"email"}',
       case when n <> 5 then timestamptz '2020-03-02 12:01+00' end
from generate_series(1, 9) n;
create temp table who on commit drop as
    select username::text as name, id from public.profiles where username::text like 'aboard\_%';
grant select on who to public;
update public.profiles set created_at = '2020-03-02 12:00+00', username_chosen_at = '2020-03-02 12:00+00'
where id in (select id from who);
-- 7 had the old welcome and came back to finish the new one; 8 had only the
-- old one, in a tab still open on it.
update public.profiles set created_at = '2020-02-20 12:00+00' where username = 'aboard_7';
update public.profiles set onboarded_at = '2020-03-03 12:00+00' where username in ('aboard_1', 'aboard_7', 'aboard_8');

insert into public.onboardings (user_id, aim, first_aim, step, genres, device, started_at, finished_at)
select w.id, x.aim, x.first_aim, x.step, x.genres::text[], x.device, timestamptz '2020-03-02 12:00+00', x.finished_at::timestamptz
from (values
    ('aboard_1', 'played', 'played', 'finish', '{}', 'phone', '2020-03-02 12:05+00'),
    ('aboard_2', 'new', 'backlog', 'wishlist', '{rpg,cosy,puzzle}', 'phone', null),
    ('aboard_3', 'backlog', 'backlog', 'backlog', '{}', 'computer', null),
    ('aboard_4', null, null, 'question', '{}', 'phone', null),
    ('aboard_6', 'around', 'around', 'look', '{}', null, null),
    ('aboard_7', 'played', 'played', 'finish', '{}', 'phone', '2020-03-02 12:30+00')
) as x (name, aim, first_aim, step, genres, device, finished_at)
join who w on w.name = x.name;

insert into public.welcome_events (user_id, step, action, detail, created_at)
select w.id, e.step, e.action, e.detail, timestamptz '2020-03-02 12:00+00' + e.n * interval '1 minute'
from (values
    (1, 'aboard_1', 'question', 'next', null), (2, 'aboard_1', 'played', 'next', null),
    (3, 'aboard_1', 'played_rate', 'skip', null), (4, 'aboard_1', 'look', 'next', null),
    -- 2 got a long way as a backlog, then changed their answer.
    (1, 'aboard_2', 'question', 'next', null), (2, 'aboard_2', 'backlog', 'next', null),
    (3, 'aboard_2', 'look', 'open', null), (4, 'aboard_2', 'question', 'next', null),
    (5, 'aboard_2', 'genres', 'next', null), (6, 'aboard_2', 'wishlist', 'open', null),
    -- 3 gave up on Steam and brought a spreadsheet.
    (1, 'aboard_3', 'question', 'next', null), (2, 'aboard_3', 'import', 'open', 'steam'),
    (3, 'aboard_3', 'import', 'stop', 'steam'), (4, 'aboard_3', 'import', 'open', 'sheet'),
    (5, 'aboard_3', 'import', 'next', 'sheet'),
    (1, 'aboard_7', 'privacy', 'open', null), (1, 'aboard_8', 'done', 'open', null)
) as e (n, name, step, action, detail)
join who w on w.name = e.name
order by e.n;
update public.welcome_events set created_at = '2020-02-20 12:00+00'
where user_id = (select id from who where name = 'aboard_7');

insert into public.activity_events (actor_id, kind, game_id, subject_id, created_at)
select w.id, 'log_added', g, g::text, timestamptz '2020-03-02 13:00+00' + (g / 4) * interval '2 days'
from who w cross join generate_series(1, 4) g where w.name = 'aboard_1';
insert into public.user_active_days (user_id, day)
select id, date '2020-03-10' from who where name = 'aboard_1'
union all select id, '2020-04-05' from who where name = 'aboard_3'
on conflict do nothing;

create temp table r on commit drop as select admin_onboarding('2020-03-01', '2020-03-02') as j;
create temp table res on commit drop as
    select x.* from r, jsonb_to_recordset(j -> 'results')
        as x (answer text, joined int, finished int, day_due int, day_games int, day_three int,
              week_due int, back_week int, month_due int, back_month int);
create function pg_temp.passed(p_route text) returns int[] language sql as
    $$ select array_agg((s ->> 'passed')::int) from r, jsonb_array_elements(j #> array['journeys', p_route]) s $$;

select set_eq('select answer, joined from res',
    $$values ('everyone', 7), ('played', 1), ('new', 1), ('backlog', 1), ('around', 1), ('none', 3)$$,
    'everyone who joined is under one answer, or under none');
select is((select sum(joined)::int from res where answer <> 'everyone'), (select joined from res where answer = 'everyone'),
    'and the answers add up to them all');
select is((select (j ->> 'changed')::int from r), 1, 'who changed their answer is counted');
select is(pg_temp.passed('everyone'), array[7, 6, 6, 4, 2, 1, 1],
    'everyone''s line has the stages the routes share, and genres aren''t games');
select is(pg_temp.passed('played'), array[1, 1, 1, 1, 1, 1], 'a route has its own steps');
select is(pg_temp.passed('new'), array[1, 1, 0, 0, 0, 0],
    'a new answer starts the way over, however far the last one went');
select is(pg_temp.passed('backlog'), array[1, 0, 0, 0, 0, 0], 'importing isn''t yet past the step');
select is(pg_temp.passed('around'), array[1, 1, 1, 0, 0, 0],
    'the step saved with the account counts when none were sent');
select is((select j #>> '{journeys,played,2,skipped}' from r), '1', 'a skip is counted on its step');
select is((select finished from res where answer = 'everyone'), 1, 'finishing is counted');
select results_eq($$select day_games, day_three from res where answer = 'played'$$, $$values (3, 1)$$,
    'only the first day''s games count as day one');
select results_eq($$select week_due, back_week, back_month from res where answer = 'everyone'$$, $$values (7, 2, 1)$$,
    'coming back after a month is also coming back after a week');
select set_eq($$select x ->> 'genre' from r, jsonb_array_elements(j -> 'genres') x$$, array['rpg', 'cosy', 'puzzle'],
    'the genres picked are listed');
select set_eq($$select x ->> 'kind' as a, x ->> 'started' as b, x ->> 'finished' as c from r, jsonb_array_elements(j -> 'imports') x$$,
    $$values ('steam', '1', '0'), ('sheet', '1', '1')$$, 'imports say which kind, and who finished');
select set_eq($$select x ->> 'device' as a, x ->> 'joined' as b, x ->> 'finished' as c from r, jsonb_array_elements(j -> 'devices') x$$,
    $$values ('phone', '3', '1'), ('computer', '1', '0')$$, 'and phones are apart from computers');
select is((select (j ->> 'typical_seconds')::int from r), 300, 'the typical time is start to finish');
select is(jsonb_array_length(admin_onboarding('2019-01-01', '2019-01-02') -> 'results'), 1,
    'a period nobody joined in is empty, not an error');

select is((admin_welcome('2020-02-01', '2020-03-02') ->> 'joined')::int, 2,
    'the old figures count only those who had the old welcome');
select is((admin_welcome('2020-02-01', '2020-03-02') #>> '{steps,8,reached}')::int, 1,
    'and finishing the new one isn''t finishing the old');

select set_eq(
    $$select w.name, s.step, s.aim from admin_onboarding_steps((select array_agg(id) from who)) s join who w on w.id = s.user_id$$,
    $$values ('aboard_1', 'done', 'played'), ('aboard_2', 'wishlist', 'new'), ('aboard_3', 'backlog', 'backlog'),
             ('aboard_4', 'question', null), ('aboard_5', 'joined', null), ('aboard_6', 'look', 'around'),
             ('aboard_7', 'done', 'played'), ('aboard_8', 'done', null), ('aboard_9', 'username', null)$$,
    'the list of people has where each is and their answer');
select is(admin_welcome_path((select id from who where name = 'aboard_2')) ->> 'first_aim', 'backlog',
    'a path has the first answer');
select is(admin_welcome_path((select id from who where name = 'aboard_3')) #>> '{events,1,detail}', 'steam',
    'and which import it was');

select ok(not has_function_privilege('authenticated', 'admin_onboarding(date, date)', 'execute')
    and not has_function_privilege('authenticated', 'admin_onboarding_steps(uuid[])', 'execute')
    and not has_function_privilege('authenticated', 'onboarding_cohort(date, date)', 'execute')
    and not has_function_privilege('authenticated', 'admin_welcome(date, date)', 'execute')
    and not has_function_privilege('authenticated', 'admin_welcome_path(uuid)', 'execute'),
    'members can''t call any of them');
select ok(not has_function_privilege('anon', 'admin_onboarding(date, date)', 'execute')
    and not has_function_privilege('anon', 'admin_onboarding_steps(uuid[])', 'execute')
    and not has_function_privilege('anon', 'onboarding_cohort(date, date)', 'execute'),
    'nor visitors');
select ok(not has_table_privilege('authenticated', 'onboardings', 'select'), 'nor read the answers');

select * from finish();
rollback;
