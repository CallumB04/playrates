-- Who has room for one of the first two weeks' nudges, and what they've done.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(22);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data) values
    ('fc000001-0000-4000-8000-000000000001', 'fs1@test.test', now(),
     '{"username":"fs_done"}', '{"provider":"email"}'),
    ('fc000002-0000-4000-8000-000000000001', 'fs2@test.test', now(),
     '{"username":"fs_welcome","tips":true}', '{"provider":"email"}');
update profiles set onboarded_at = now() where username = 'fs_done';
delete from notifications where user_id = 'fc000001-0000-4000-8000-000000000001';

select is((select email_prefs from profiles where username = 'fs_welcome'),
    '{"news": false}'::jsonb, 'signing up asks for no emails but the news');

create function pg_temp.joined(ago interval) returns void language sql as $$
    update profiles set created_at = now() - ago where username::text like 'fs\_%';
$$;
create function pg_temp.told(what text, ago interval, told_about text default null)
returns void language sql as $$
    insert into notifications (user_id, kind, data, created_at)
    values ('fc000001-0000-4000-8000-000000000001', what,
            jsonb_strip_nulls(jsonb_build_object('about', told_about)), now() - ago);
$$;
create function pg_temp.due() returns setof text language sql as $$
    select p.username::text from first_steps_members(now(), 100000) m
    join profiles p on p.id = m.user_id where p.username::text like 'fs\_%';
$$;

select pg_temp.joined('20 hours');
select is_empty('select pg_temp.due()', 'nobody on the day they join');
select pg_temp.joined('30 hours');
select results_eq('select pg_temp.due()', $$values ('fs_done')$$,
    'day 1, once the welcome is behind them');
select pg_temp.joined('4 days');
select isnt_empty('select pg_temp.due()', 'day 3, with room to wait');
select pg_temp.joined('7 days 12 hours');
select is_empty('select pg_temp.due()', 'nothing between them');
select pg_temp.joined('8 days 1 hour');
select isnt_empty('select pg_temp.due()', 'day 8');
select pg_temp.joined('27 days 1 hour');
select isnt_empty('select pg_temp.due()', 'day 27');
select pg_temp.joined('29 days 1 hour');
select is_empty('select pg_temp.due()', 'then never again');

select pg_temp.joined('4 days 12 hours');
select pg_temp.told('first_steps', '30 hours', 'rate');
select is_empty('select pg_temp.due()', 'one for each of the days');
select pg_temp.joined('8 days 2 hours');
select is((select told from first_steps_members(now(), 100000)
           where user_id = 'fc000001-0000-4000-8000-000000000001'),
    array['rate'], 'and the next knows what the last was about');
select pg_temp.told('feedback_ask', '3 hours');
select is_empty('select pg_temp.due()', 'never two nudges in a day');
update notifications set created_at = now() - interval '22 hours' where kind = 'feedback_ask';
select isnt_empty('select pg_temp.due()', 'but yesterday''s is no bar');

insert into games (slug, title, release_date, release_precision, has_sexual_content) values
    ('fs-out', 'Out', current_date - 10, null, false),
    ('fs-soon', 'Soon', current_date + 10, 'day', false),
    ('fs-vague', 'Vague', current_date + 5, 'month', false),
    ('fs-a', 'A', null, null, false), ('fs-b', 'B', null, null, false),
    ('fs-c', 'C', null, null, false), ('fs-adult', 'Adult', null, null, true);
create function pg_temp.log(game text, shelf text, score numeric, ago interval)
returns void language sql as $$
    insert into game_logs (user_id, game_id, status, rating, created_at)
    select 'fc000001-0000-4000-8000-000000000001', id, shelf, score, now() - ago
    from games where slug = game::citext;
$$;
select is((select rate_id from first_steps_members(now(), 100000)
           where user_id = 'fc000001-0000-4000-8000-000000000001'),
    null, 'nobody is asked about a game they never logged');

select pg_temp.log('fs-a', 'played', 8, '3 hours'), pg_temp.log('fs-b', 'played', null, '2 hours'),
       pg_temp.log('fs-adult', 'played', null, '1 hour'), pg_temp.log('fs-c', 'backlog', null, '1 hour'),
       pg_temp.log('fs-out', 'wishlist', null, '5 hours'), pg_temp.log('fs-vague', 'wishlist', null, '4 hours');
select results_eq(
    $$select games, playing, backlog, wishlist, favourites from first_steps_members(now(), 100000)
      where user_id = 'fc000001-0000-4000-8000-000000000001'$$,
    $$values (6, 0, 1, 2, 0)$$, 'what they have done');
select is((select rate_title from first_steps_members(now(), 100000)
           where user_id = 'fc000001-0000-4000-8000-000000000001'),
    'B', 'the last they played and did not rate, adult games aside');
select is((select wish_title from first_steps_members(now(), 100000)
           where user_id = 'fc000001-0000-4000-8000-000000000001'),
    'Out', 'a wishlisted game that is out, not one with only a rough date');
select pg_temp.log('fs-soon', 'wishlist', null, '1 hour');
select is((select wish_title from first_steps_members(now(), 100000)
           where user_id = 'fc000001-0000-4000-8000-000000000001'),
    'Soon', 'or one about to be, first');
insert into game_logs (user_id, game_id, status, system_slug)
select 'fc000001-0000-4000-8000-000000000001', id, 'playing', 'playstation5'
from games where slug in ('fs-soon', 'fs-out');
select is((select wish_title from first_steps_members(now(), 100000)
           where user_id = 'fc000001-0000-4000-8000-000000000001'),
    null, 'and never one they have played');

select results_eq(
    $$select friends, lists, look, review_title from first_steps_members(now(), 100000)
      where user_id = 'fc000001-0000-4000-8000-000000000001'$$,
    $$values (0, 0, false, 'A')$$, 'what else there is to do, and what they loved without a word');
insert into reviews (user_id, game_id, body, log_id)
select user_id, game_id, 'Good', id from game_logs
where user_id = 'fc000001-0000-4000-8000-000000000001' and rating = 8;
select is((select review_title from first_steps_members(now(), 100000)
           where user_id = 'fc000001-0000-4000-8000-000000000001'),
    null, 'until they have reviewed it');

select ok(not has_function_privilege('authenticated', 'public.first_steps_members(timestamptz, int)', 'execute'),
    'not open to the browser');
select hasnt_function('public', 'first_fortnight_members', 'the emails it replaced are gone');

select * from finish();
rollback;
