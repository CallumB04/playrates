-- Who is due an email of their first two weeks.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(18);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data) values
    ('fc000001-0000-4000-8000-000000000001', 'ff1@test.test', now(),
     '{"username":"ff_yes","tips":true}', '{"provider":"email"}'),
    ('fc000002-0000-4000-8000-000000000001', 'ff2@test.test', now(),
     '{"username":"ff_no","tips":false}', '{"provider":"email"}'),
    ('fc000003-0000-4000-8000-000000000001', 'ff3@test.test', now(),
     '{"username":"ff_old"}', '{"provider":"email"}');

select is((select email_prefs from profiles where username = 'ff_yes'),
    '{"news": false, "tips": true}'::jsonb, 'ticked: on, and news as it was');
select is((select email_prefs from profiles where username = 'ff_no'),
    '{"news": false}'::jsonb, 'unticked: off');

create function pg_temp.joined(ago interval) returns void language sql as $$
    update profiles set created_at = now() - ago, last_seen_at = now() - ago
    where username::text like 'ff\_%';
$$;
create function pg_temp.due() returns table (username text, stage text) language sql as $$
    select username, stage from first_fortnight_members(now(), 100000)
    where username like 'ff\_%';
$$;

select pg_temp.joined('30 hours');
select results_eq('select * from pg_temp.due()', $$values ('ff_yes', 'day_1')$$,
    'only the one who ticked');
select pg_temp.joined('20 hours');
select is_empty('select * from pg_temp.due()', 'nobody on the day they join');
select pg_temp.joined('4 days');
select results_eq('select stage from pg_temp.due()', $$values ('day_3')$$, 'day 3, with room to wait');
select pg_temp.joined('6 days 12 hours');
select is_empty('select * from pg_temp.due()', 'nothing between them');
select pg_temp.joined('7 days 1 hour');
select results_eq('select stage from pg_temp.due()', $$values ('day_7')$$, 'day 7');
select pg_temp.joined('14 days 1 hour');
select results_eq('select stage from pg_temp.due()', $$values ('day_14')$$, 'day 14');
select pg_temp.joined('17 days 1 hour');
select is_empty('select * from pg_temp.due()', 'then never again');

select pg_temp.joined('30 hours');
insert into email_messages (user_id, to_address, kind, subject, status, sent_at)
values ('fc000001-0000-4000-8000-000000000001', 'ff1@test.test', 'friend_request', 'Hi', 'delivered', now() - interval '3 hours');
select is_empty('select * from pg_temp.due()', 'never two of our emails in a day');
update email_messages set sent_at = now() - interval '22 hours' where to_address = 'ff1@test.test';
select isnt_empty('select * from pg_temp.due()', 'but yesterday''s is no bar');

insert into email_log (user_id, kind, ref)
values ('fc000001-0000-4000-8000-000000000001', 'first_fortnight', 'day_1');
select is_empty('select * from pg_temp.due()', 'each goes once');
delete from email_log where user_id = 'fc000001-0000-4000-8000-000000000001';

update profiles set email_prefs = '{"tips": true, "all": false}' where username = 'ff_yes';
select is_empty('select * from pg_temp.due()', 'every email off means these too');
update profiles set email_prefs = '{"tips": true}' where username = 'ff_yes';
update auth.users set email_confirmed_at = null where email = 'ff1@test.test';
select is_empty('select * from pg_temp.due()', 'nor to an address never confirmed');
update auth.users set email_confirmed_at = now() where email = 'ff1@test.test';

insert into games (slug, title, release_date) values
    ('ff-out', 'Out', current_date - 10), ('ff-soon', 'Soon', current_date + 10),
    ('ff-a', 'A', null), ('ff-b', 'B', null);
insert into game_logs (user_id, game_id, status, rating)
select 'fc000001-0000-4000-8000-000000000001', g.id, v.status, v.rating
from (values ('ff-soon', 'wishlist', null), ('ff-out', 'wishlist', null),
             ('ff-a', 'played', 8), ('ff-b', 'playing', null)) v (slug, status, rating)
join games g on g.slug = v.slug;
select results_eq(
    $$select games, rated, unrated, playing, backlog
      from first_fortnight_members(now(), 100000) where username = 'ff_yes'$$,
    $$values (4, 1, 1, 1, 0)$$, 'what they have done');
select is((select g.slug from first_fortnight_members(now(), 100000) m
           join games g on g.id = m.wishlist_game where m.username = 'ff_yes'),
    'ff-out', 'a wishlisted game that is out');

update profiles set last_seen_at = created_at + interval '2 days'
where username = 'ff_yes';
select is((select seen_since from first_fortnight_members(now(), 100000) where username = 'ff_yes'),
    true, 'and whether they have been back');

select ok(not has_function_privilege('authenticated', 'public.first_fortnight_members(timestamptz, int)', 'execute'),
    'not open to the browser');

select * from finish();
rollback;
