-- Where new members stop: how far each got, what they skipped, and one
-- member's own path.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(22);

delete from public.welcome_events;
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
select ('e' || n || '000000-0000-4000-8000-00000000000' || n)::uuid, 'e' || n || '@test.test',
       jsonb_build_object('username', 'welcome_' || n), '{"provider":"email"}',
       case when n <> 5 then timestamptz '2020-01-02 12:01+00' end
from generate_series(1, 6) n;

-- 6 joined before steps were kept; the rest on the day they were.
update public.profiles set created_at = '2020-01-02 12:00+00', username_chosen_at = '2020-01-02 12:00+00'
where username::text like 'welcome\_%';
update public.profiles set created_at = '2020-01-01 12:00+00' where username = 'welcome_6';

create temp table who on commit drop as
    select username::text as name, id from public.profiles where username::text like 'welcome\_%';

insert into public.welcome_events (user_id, step, action, created_at)
select w.id, e.step, e.action, timestamptz '2020-01-02 12:00+00' + e.n * interval '1 minute'
from (values
    -- 1 went all the way, skipping their name.
    (0, 'welcome_1', 'you', 'open'), (1, 'welcome_1', 'you', 'skip'),
    (2, 'welcome_1', 'privacy', 'open'), (3, 'welcome_1', 'privacy', 'next'),
    (4, 'welcome_1', 'games', 'open'), (5, 'welcome_1', 'games', 'next'),
    (6, 'welcome_1', 'rate', 'open'), (7, 'welcome_1', 'tour', 'open'),
    (8, 'welcome_1', 'done', 'open'),
    -- 2 left at the games, then started again in a new tab.
    (1, 'welcome_2', 'you', 'open'), (2, 'welcome_2', 'privacy', 'open'),
    (3, 'welcome_2', 'games', 'open'), (9, 'welcome_2', 'you', 'open'),
    -- 3 went off to import from Steam.
    (1, 'welcome_3', 'games', 'open'), (2, 'welcome_3', 'games', 'import')
) as e (n, name, step, action)
join who w on w.name = e.name
order by e.n;
insert into public.activity_events (actor_id, kind, subject_id)
select id, 'log_added', '1' from who where name = 'welcome_1';

create temp table r on commit drop as
    select admin_welcome('2020-01-01', '2020-01-02') as j;
create temp table s on commit drop as
    select x.* from r, jsonb_to_recordset(j -> 'steps')
        as x (step text, reached int, skipped int, stopped int,
              passed int, passed_skipping int, nothing_to_ask int, by_import int);

select is((select (j ->> 'joined')::int from r), 5,
    'someone who joined before steps were kept isn''t counted as stopped');
select results_eq($$select reached from s$$, array[5, 4, 4, 3, 3, 3, 1, 1, 1],
    'each step counts everyone who got that far, even if they started again');
select results_eq($$select stopped from s$$, array[1, 0, 1, 0, 0, 1, 0, 0, 0],
    'and everyone who got no further');
select is((select skipped from s where step = 'you'), 1, 'skips are counted on their step');
select results_eq($$select passed from s$$, array[5, 4, 4, 3, 3, 2, 2, 2, 1],
    'each step says who got past it, those off to import among them');
select is((select passed_skipping from s where step = 'you'), 1, 'and how many of them skipped it');
select results_eq($$select by_import from s$$, array[0, 0, 0, 0, 0, 1, 1, 1, 0],
    'the import takes them past the step they left at and the rest');
select ok((select bool_and(passed >= passed_skipping + nothing_to_ask + by_import) from s), 'no one is counted twice');
select is((select (j ->> 'logged_early')::int from r), 0, 'who logged without finishing is counted apart');
select is((select (j ->> 'imported')::int from r), 1, 'leaving for the import is no stop');
select is((select (j ->> 'logged')::int from r), 1, 'who logged a game is counted apart');
select set_eq(
    $$select x ->> 'username' as name, x ->> 'step' as step from r, jsonb_array_elements(j -> 'stuck') x$$,
    $$values ('welcome_2', 'games'), ('welcome_4', 'username'), ('welcome_5', 'joined')$$,
    'the people who stopped are named, with where');
select is((admin_welcome('2019-01-01', '2019-01-02') ->> 'joined')::int, 0,
    'a period nobody joined in is empty, not an error');

insert into public.client_errors (message, path, user_id, created_at)
select 'It broke', '/', id, timestamptz '2020-01-02 12:03+00' from who where name = 'welcome_2';
select is(jsonb_array_length(admin_welcome_path((select id from who where name = 'welcome_2')) -> 'events'), 4,
    'a member''s path has every step in it');
select is(admin_welcome_path((select id from who where name = 'welcome_2')) #>> '{errors,0,message}', 'It broke',
    'and what broke on them');
select is(admin_welcome_path((select id from who where name = 'welcome_6')), null,
    'there is no path for someone who joined before');

select set_eq(
    $$select w.name, s.step from admin_welcome_steps((select array_agg(id) from who)) s join who w on w.id = s.user_id$$,
    $$values ('welcome_1', 'done'), ('welcome_2', 'games'), ('welcome_3', 'games'),
             ('welcome_4', 'username'), ('welcome_5', 'joined'), ('welcome_6', 'username')$$,
    'everyone on the list has the furthest step they got to');

update public.profiles set onboarded_at = '2020-01-02 13:00+00' where username = 'welcome_4';
select is((select step from admin_welcome_steps((select array_agg(id) from who where name = 'welcome_4'))), 'done',
    'and is done once they finish');
select is((admin_welcome('2020-01-02', '2020-01-02') #>> '{steps,8,reached}')::int, 2,
    'someone who finished in an old tab got all the way');

select ok(not has_function_privilege('authenticated', 'admin_welcome(date, date)', 'execute')
    and not has_function_privilege('authenticated', 'admin_welcome_path(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'admin_welcome_steps(uuid[])', 'execute'),
    'members can''t call any of them');
select ok(not has_table_privilege('authenticated', 'welcome_events', 'select')
    and not has_table_privilege('authenticated', 'patch_note_drafts', 'select')
    and not has_table_privilege('anon', 'patch_note_drafts', 'select'),
    'nor read the steps, nor a draft of the patch notes');

delete from auth.users where id = (select id from who where name = 'welcome_2');
select is((select count(*)::int from public.welcome_events w join who on who.id = w.user_id
           where who.name = 'welcome_2'), 0, 'they go with the account');

select * from finish();
rollback;
