-- A missed week takes one shield, however many times it's asked for.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values
    ('b9100000-0000-4000-8000-000000000001', 'ss1@test.test', '{"username":"ss_one"}');
insert into user_items (user_id, item, quantity)
values ('b9100000-0000-4000-8000-000000000001', 'streak_shield', 2);

select ok(spend_streak_shield('b9100000-0000-4000-8000-000000000001', '2026-12-14'),
    'spends one on a missed week');
select ok(not spend_streak_shield('b9100000-0000-4000-8000-000000000001', '2026-12-14'),
    'refuses a second for the same week');
select is(
    (select quantity from user_items
     where user_id = 'b9100000-0000-4000-8000-000000000001' and item = 'streak_shield'),
    1, 'so only one has gone');

select ok(spend_streak_shield('b9100000-0000-4000-8000-000000000001', '2026-12-07'),
    'another week takes another');
select ok(not spend_streak_shield('b9100000-0000-4000-8000-000000000001', '2026-11-30'),
    'none left is none spent');
select is(
    (select count(*)::int from streak_shields_used
     where user_id = 'b9100000-0000-4000-8000-000000000001'),
    2, 'and leaves that week uncovered');

select ok(not has_function_privilege('authenticated',
        'public.spend_streak_shield(uuid, date)', 'execute'),
    'the browser cannot spend anyone''s');

select * from finish();
rollback;
