-- A year's stats are the games started or finished in it: never one that was
-- only logged or edited then.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values
    ('c1000000-0000-4000-8000-000000000001', 'ys1@test.test', '{"username":"ys_one"}');

insert into games (slug, title) values
    ('ys-old', 'YS Old'), ('ys-started', 'YS Started'), ('ys-plain', 'YS Plain'),
    ('ys-undated', 'YS Undated'), ('ys-across', 'YS Across');

insert into game_logs (user_id, game_id, status, start_date, finish_date, hours_played, created_at)
select 'c1000000-0000-4000-8000-000000000001', g.id, v.status, v.started, v.finished, v.hours, v.created
from (values
    ('ys-old', 'played', '2018-12-01'::date, '2019-03-01'::date, 229.5, '2025-01-01'::timestamptz),
    ('ys-started', 'playing', '2026-02-01'::date, null::date, 10.0, '2025-12-30'::timestamptz),
    ('ys-plain', 'backlog', null::date, null::date, 5.0, '2026-01-05'::timestamptz),
    ('ys-undated', 'played', null::date, null::date, 400.0, '2026-01-05'::timestamptz),
    ('ys-across', 'played', '2025-11-01'::date, '2026-01-10'::date, 30.0, '2026-01-10'::timestamptz)
) v (slug, status, started, finished, hours, created)
join games g on g.slug = v.slug;

-- Every log edited this year, which once pulled them all into it.
update game_logs set updated_at = '2026-06-01'
where user_id = 'c1000000-0000-4000-8000-000000000001';

select is(
    (select log_count from user_log_stats('c1000000-0000-4000-8000-000000000001', 2026)),
    2, 'counts a game started or finished this year, not one only logged or edited in it');

select is(
    (select hours_played from user_log_stats('c1000000-0000-4000-8000-000000000001', 2026)),
    40.0, 'brings in no hours from other years, or with no dates');

select is(
    (select backlog + wishlist from user_log_stats('c1000000-0000-4000-8000-000000000001', 2026)),
    0, 'leaves out what is only saved for later');

select is(
    (select log_count from user_log_stats('c1000000-0000-4000-8000-000000000001', 2025)),
    1, 'counts a game played over new year in both');

select is(
    (select log_count from user_log_stats('c1000000-0000-4000-8000-000000000001')),
    5, 'counts every log for all time');

select is(
    (select hours_played from user_log_stats('c1000000-0000-4000-8000-000000000001', 2019)),
    229.5, 'counts the hours in the year the game was finished');

select ok(
    not has_function_privilege('authenticated', 'public.user_log_stats(uuid, int)', 'execute'),
    'the browser cannot call it');

select * from finish();
rollback;
