-- A year's stats count a log by when it was finished, else started, else
-- created: never by updated_at, which moves on every edit.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

insert into auth.users (id, email, raw_user_meta_data) values
    ('c1000000-0000-4000-8000-000000000001', 'ys1@test.test', '{"username":"ys_one"}');

insert into games (slug, title) values
    ('ys-old', 'YS Old'), ('ys-started', 'YS Started'), ('ys-plain', 'YS Plain');

insert into game_logs (user_id, game_id, status, start_date, finish_date, hours_played, created_at)
select 'c1000000-0000-4000-8000-000000000001', g.id, v.status, v.started, v.finished, v.hours, v.created
from (values
    ('ys-old', 'played', '2018-12-01'::date, '2019-03-01'::date, 229.5, '2025-01-01'::timestamptz),
    ('ys-started', 'playing', '2026-02-01'::date, null::date, 10.0, '2025-12-30'::timestamptz),
    ('ys-plain', 'backlog', null::date, null::date, 5.0, '2026-01-05'::timestamptz)
) v (slug, status, started, finished, hours, created)
join games g on g.slug = v.slug;

-- Every log edited this year, which once pulled them all into it.
update game_logs set updated_at = '2026-06-01'
where user_id = 'c1000000-0000-4000-8000-000000000001';

select is(
    (select log_count from user_log_stats('c1000000-0000-4000-8000-000000000001', 2026)),
    2, 'counts a log started or made this year, not one finished in 2019 and edited since');

select is(
    (select hours_played from user_log_stats('c1000000-0000-4000-8000-000000000001', 2026)),
    15.0, 'brings no old hours into this year');

select is(
    (select hours_played from user_log_stats('c1000000-0000-4000-8000-000000000001', 2019)),
    229.5, 'counts the hours in the year the game was finished');

select ok(
    not has_function_privilege('authenticated', 'public.user_log_stats(uuid, int)', 'execute'),
    'the browser cannot call it');

select * from finish();
rollback;
