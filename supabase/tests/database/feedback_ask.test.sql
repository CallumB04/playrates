-- Who is asked, once, how they find PlayRates.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
    ('bd100000-0000-4000-8000-000000000001', 'fa1@test.test', '{"username":"fa_one"}');
update profiles set last_seen_at = now(), created_at = now() - interval '10 days'
where id = 'bd100000-0000-4000-8000-000000000001';

create function pg_temp.asked() returns boolean language sql as $$
    select 'bd100000-0000-4000-8000-000000000001' in (select feedback_ask_members(now(), 100000));
$$;

insert into games (slug, title) select 'fa-' || i, 'FA ' || i from generate_series(1, 6) i;
insert into game_logs (user_id, game_id, status, rating)
select 'bd100000-0000-4000-8000-000000000001', id, 'played',
       case when slug in ('fa-1', 'fa-2') then 8 end
from games where slug in ('fa-1', 'fa-2', 'fa-3', 'fa-4');
select is(pg_temp.asked(), false, 'four games and two ratings is too soon');

insert into game_logs (user_id, game_id, status, rating)
select 'bd100000-0000-4000-8000-000000000001', id, 'wishlist', null from games where slug = 'fa-6';
select is(pg_temp.asked(), false, 'a wish is not a game played');

insert into game_logs (user_id, game_id, status, rating)
select 'bd100000-0000-4000-8000-000000000001', id, 'playing', null from games where slug = 'fa-5';
select is(pg_temp.asked(), false, 'five games alone, as an import leaves them, is not enough');

update game_logs set rating = 7
where user_id = 'bd100000-0000-4000-8000-000000000001'
  and game_id = (select id from games where slug = 'fa-3');
select is(pg_temp.asked(), true, 'five games and three ratings is');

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
