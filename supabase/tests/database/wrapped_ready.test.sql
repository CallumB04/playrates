-- The members told their Wrapped is ready: seen lately, with enough games
-- in the year by the same rule Wrapped counts them, adult games only for
-- those who chose them. 2033, so a seeded local database has no one else.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data) values
    ('c3100000-0000-4000-8000-000000000001', 'wrr1@test.test', '{"username":"wrr_one"}'),
    ('c3200000-0000-4000-8000-000000000002', 'wrr2@test.test', '{"username":"wrr_two"}'),
    ('c3300000-0000-4000-8000-000000000003', 'wrr3@test.test', '{"username":"wrr_three"}'),
    ('c3400000-0000-4000-8000-000000000004', 'wrr4@test.test', '{"username":"wrr_four"}'),
    ('c3500000-0000-4000-8000-000000000005', 'wrr5@test.test', '{"username":"wrr_five"}'),
    ('c3600000-0000-4000-8000-000000000006', 'wrr6@test.test', '{"username":"wrr_six"}'),
    ('c3700000-0000-4000-8000-000000000007', 'wrr7@test.test', '{"username":"wrr_seven"}');

update public.profiles set last_seen_at = '2033-06-01'
where id in ('c3100000-0000-4000-8000-000000000001', 'c3200000-0000-4000-8000-000000000002',
             'c3400000-0000-4000-8000-000000000004', 'c3500000-0000-4000-8000-000000000005',
             'c3600000-0000-4000-8000-000000000006', 'c3700000-0000-4000-8000-000000000007');
update public.profiles set last_seen_at = '2033-01-01'
where id = 'c3300000-0000-4000-8000-000000000003';
update public.profiles set show_sexual_content = true
where id = 'c3500000-0000-4000-8000-000000000005';

insert into games (id, slug, title, has_sexual_content)
overriding system value
values
    (990301, 'wrr-a', 'WRR A', false),
    (990302, 'wrr-b', 'WRR B', false),
    (990303, 'wrr-c', 'WRR C', false),
    (990305, 'wrr-d', 'WRR D', false),
    (990304, 'wrr-adult', 'WRR Adult', true);

insert into platforms (slug, display_name, sort_order)
values ('wrrfam', 'Wrapped ready family', 991) on conflict do nothing;
insert into platform_systems (slug, platform_slug, display_name, sort_order)
values ('wrr-a', 'wrrfam', 'Wrapped ready A', 1) on conflict do nothing;

insert into game_logs (user_id, game_id, status, start_date, finish_date, created_at, system_slug)
values
    -- One: a finish, a start, and a start finished the year after, with
    -- an undated one that makes no fourth.
    ('c3100000-0000-4000-8000-000000000001', 990305, 'played', null, null, '2033-04-01', null),
    ('c3100000-0000-4000-8000-000000000001', 990301, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3100000-0000-4000-8000-000000000001', 990302, 'playing', '2033-03-01', null, '2030-01-01', null),
    ('c3100000-0000-4000-8000-000000000001', 990303, 'played', '2033-12-20', '2034-01-02', '2030-01-01', null),
    -- Two: one game twice, and a 2019 finish only made in the year.
    ('c3200000-0000-4000-8000-000000000002', 990301, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3200000-0000-4000-8000-000000000002', 990301, 'played', null, '2033-05-01', '2030-01-01', 'wrr-a'),
    ('c3200000-0000-4000-8000-000000000002', 990302, 'played', null, '2033-06-01', '2030-01-01', null),
    ('c3200000-0000-4000-8000-000000000002', 990303, 'played', null, '2019-01-01', '2033-04-01', null),
    -- Six: three games logged in the year with no dates.
    ('c3600000-0000-4000-8000-000000000006', 990301, 'played', null, null, '2033-04-01', null),
    ('c3600000-0000-4000-8000-000000000006', 990302, 'played', null, null, '2033-04-01', null),
    ('c3600000-0000-4000-8000-000000000006', 990303, 'played', null, null, '2033-04-01', null),
    -- Seven: the same, but for one game dated in the year.
    ('c3700000-0000-4000-8000-000000000007', 990301, 'played', null, null, '2033-04-01', null),
    ('c3700000-0000-4000-8000-000000000007', 990302, 'played', null, null, '2033-04-01', null),
    ('c3700000-0000-4000-8000-000000000007', 990303, 'played', null, '2033-04-01', '2033-04-01', null),
    -- Three: enough games, but not seen lately.
    ('c3300000-0000-4000-8000-000000000003', 990301, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3300000-0000-4000-8000-000000000003', 990302, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3300000-0000-4000-8000-000000000003', 990303, 'played', null, '2033-02-01', '2030-01-01', null),
    -- Four and five: two games and an adult one.
    ('c3400000-0000-4000-8000-000000000004', 990301, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3400000-0000-4000-8000-000000000004', 990302, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3400000-0000-4000-8000-000000000004', 990304, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3500000-0000-4000-8000-000000000005', 990301, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3500000-0000-4000-8000-000000000005', 990302, 'played', null, '2033-02-01', '2030-01-01', null),
    ('c3500000-0000-4000-8000-000000000005', 990304, 'played', null, '2033-02-01', '2030-01-01', null);

create temporary table ready as
select user_id from wrapped_ready_members(2033, '2033-03-01', 3);

select ok(exists (select 1 from ready where user_id = 'c3100000-0000-4000-8000-000000000001'),
    'tells a member with enough games in the year, by a start or a finish');
select ok(exists (select 1 from ready where user_id = 'c3600000-0000-4000-8000-000000000006'),
    'tells a member with nothing dated in the year, by what they logged in it');
select ok(exists (select 1 from ready where user_id = 'c3700000-0000-4000-8000-000000000007'),
    'tells one with too few dated, by those and the undated together');
select ok(not exists (select 1 from ready where user_id = 'c3200000-0000-4000-8000-000000000002'),
    'counts a game once, and not one finished in 2019 and made this year');
select ok(not exists (select 1 from ready where user_id = 'c3300000-0000-4000-8000-000000000003'),
    'leaves out a member not seen lately');
select is(
    (select array_agg(user_id order by user_id) from ready
     where user_id in ('c3400000-0000-4000-8000-000000000004', 'c3500000-0000-4000-8000-000000000005')),
    array['c3500000-0000-4000-8000-000000000005'::uuid],
    'counts an adult game only for a member who chose to see them');
select is(
    (select count(*)::int from wrapped_ready_members(2033, '2033-03-01', 4)),
    0, 'asks for as many as it is told, by dates alone once enough are dated');

select ok(
    not has_function_privilege('authenticated',
        'public.wrapped_ready_members(int, timestamptz, int)', 'execute')
    and not has_function_privilege('anon',
        'public.wrapped_ready_members(int, timestamptz, int)', 'execute'),
    'the browser cannot call it');

select * from finish();
rollback;
