-- The whole site's year for the Wrapped email: played games only, on the
-- year's date rule, with adult games left out. 2034, so a seeded local
-- database has nothing else in it.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
    ('c4100000-0000-4000-8000-000000000001', 'sw1@test.test', '{"username":"sw_one"}'),
    ('c4200000-0000-4000-8000-000000000002', 'sw2@test.test', '{"username":"sw_two"}');

insert into games (id, slug, title, has_sexual_content)
overriding system value
values
    (990401, 'sw-a', 'SW A', false),
    (990402, 'sw-b', 'SW B', false),
    (990403, 'sw-adult', 'SW Adult', true);

insert into game_logs (user_id, game_id, status, played_status, hours_played, start_date, finish_date, created_at)
values
    -- Both played A, one finishing it in March.
    ('c4100000-0000-4000-8000-000000000001', 990401, 'played', 'finished', 10, null, '2034-03-02', '2030-01-01'),
    ('c4200000-0000-4000-8000-000000000002', 990401, 'playing', null, 4.4, '2034-12-01', null, '2030-01-01'),
    -- One played B, started the year before: not this year's. Nor is a
    -- second log of it with no dates, made this year.
    ('c4200000-0000-4000-8000-000000000002', 990402, 'played', 'finished', 70, null, null, '2034-01-01'),
    ('c4100000-0000-4000-8000-000000000001', 990402, 'playing', null, 50, '2033-12-01', null, '2034-01-01'),
    -- An adult game played doesn't count.
    ('c4200000-0000-4000-8000-000000000002', 990403, 'played', 'finished', 99, null, '2034-03-01', '2030-01-01');

select is((site_wrapped(2034)->>'members')::int, 2, 'counts the members who played a game in the year');
select is((site_wrapped(2034)->>'totalMembers')::int, (select count(*)::int from profiles),
    'counts everyone with an account, whatever they logged');
select is((site_wrapped(2034)->>'gamesPlayed')::int, 2, 'counts each member''s games once, played ones only');
select is((site_wrapped(2034)->>'gamesFinished')::int, 1, 'counts the finishes');
select is((site_wrapped(2034)->>'hoursPlayed')::numeric, 14::numeric, 'adds the hours, rounded, leaving out adult games');
select is(site_wrapped(2034)->'months',
          '[0,0,1,0,0,0,0,0,0,0,0,1]'::jsonb,
          'counts each month by when the game was finished, else started');
select is(site_wrapped(2034)->'topGame'->>'title', 'SW A', 'names the game most members played');
select is((site_wrapped(2035)->>'members')::int, 0, 'an empty year is all zeroes');

select ok(
    not has_function_privilege('authenticated', 'public.site_wrapped(int)', 'execute'),
    'signed-in members cannot call it'
);

select * from finish();
rollback;
