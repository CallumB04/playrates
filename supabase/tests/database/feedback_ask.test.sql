-- Who is asked, once, how they find PlayRates.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
    ('bd100000-0000-4000-8000-000000000001', 'fa1@test.test', '{"username":"fa_one"}');
update profiles set last_seen_at = now(), created_at = now() - interval '10 days'
where id = 'bd100000-0000-4000-8000-000000000001';

create function pg_temp.asked() returns boolean language sql as $$
    select 'bd100000-0000-4000-8000-000000000001' in (select feedback_ask_members(now(), 100000));
$$;

-- What triggers logged on the way here isn't what's being counted.
delete from activity_events where actor_id = 'bd100000-0000-4000-8000-000000000001';

insert into games (slug, title) select 'fa-' || i, 'FA ' || i from generate_series(1, 40) i;
insert into game_logs (user_id, game_id, status)
select 'bd100000-0000-4000-8000-000000000001', id, 'played' from games where slug like 'fa-%';
select is((select count(*)::int from activity_events
           where actor_id = 'bd100000-0000-4000-8000-000000000001' and kind = 'log_added'),
          40, 'an import is logged a game at a time');
select is(pg_temp.asked(), false, 'but a library of forty is one thing done');

insert into activity_events (actor_id, kind, created_at)
select 'bd100000-0000-4000-8000-000000000001', 'log_updated', now() - interval '1 day' + i * interval '1 minute'
from generate_series(1, 8) i;
select is(pg_temp.asked(), false, 'nine is too few');

insert into activity_events (actor_id, kind, created_at)
values ('bd100000-0000-4000-8000-000000000001', 'level_up', now() - interval '2 days');
select is(pg_temp.asked(), false, 'and a level is not something they did');

insert into activity_events (actor_id, kind, created_at)
values ('bd100000-0000-4000-8000-000000000001', 'message_posted', now() - interval '2 days');
select is(pg_temp.asked(), true, 'ten is enough');

update profiles set created_at = now() - interval '1 day'
where id = 'bd100000-0000-4000-8000-000000000001';
select is(pg_temp.asked(), false, 'but never in their first few days');
update profiles set created_at = now() - interval '10 days'
where id = 'bd100000-0000-4000-8000-000000000001';

insert into feedback_asks (user_id) values ('bd100000-0000-4000-8000-000000000001');
select is(pg_temp.asked(), false, 'nor twice');
delete from feedback_asks where user_id = 'bd100000-0000-4000-8000-000000000001';
insert into feedback (user_id, rating) values ('bd100000-0000-4000-8000-000000000001', 4);
select is(pg_temp.asked(), false, 'nor once they have said');

insert into feedback_asks (user_id) values ('bd100000-0000-4000-8000-000000000001');
delete from auth.users where id = 'bd100000-0000-4000-8000-000000000001';
select is((select count(*)::int from feedback_asks
           where user_id = 'bd100000-0000-4000-8000-000000000001'), 0, 'it goes with the account');
select ok(not has_table_privilege('authenticated', 'public.feedback_asks', 'select')
          and not has_function_privilege('authenticated', 'public.feedback_ask_members(timestamptz, int)', 'execute'),
          'neither is open to the browser');

select * from finish();
rollback;
