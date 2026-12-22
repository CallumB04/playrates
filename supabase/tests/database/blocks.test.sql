-- Blocks, kept declines and "friends of friends".
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values
    ('b1000000-0000-4000-8000-000000000001', 'bl1@test.test', '{"username":"bl_one"}'),
    ('b2000000-0000-4000-8000-000000000002', 'bl2@test.test', '{"username":"bl_two"}'),
    ('b3000000-0000-4000-8000-000000000003', 'bl3@test.test', '{"username":"bl_three"}'),
    ('b4000000-0000-4000-8000-000000000004', 'bl4@test.test', '{"username":"bl_four"}');

-- One and two share three as a friend; four knows nobody.
insert into friendships (user_a_id, user_b_id, requested_by, status) values
    ('b1000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000003',
     'b1000000-0000-4000-8000-000000000001', 'accepted'),
    ('b2000000-0000-4000-8000-000000000002', 'b3000000-0000-4000-8000-000000000003',
     'b2000000-0000-4000-8000-000000000002', 'accepted');

select ok(
    have_mutual_friend('b1000000-0000-4000-8000-000000000001',
                       'b2000000-0000-4000-8000-000000000002'),
    'two people with a friend in common are friends of friends');

select ok(
    not have_mutual_friend('b1000000-0000-4000-8000-000000000001',
                           'b4000000-0000-4000-8000-000000000004'),
    'a stranger is not');

insert into friendships (user_a_id, user_b_id, requested_by, status) values
    ('b3000000-0000-4000-8000-000000000003', 'b4000000-0000-4000-8000-000000000004',
     'b4000000-0000-4000-8000-000000000004', 'declined');

select ok(
    not have_mutual_friend('b1000000-0000-4000-8000-000000000001',
                           'b4000000-0000-4000-8000-000000000004'),
    'a declined request makes no one a friend');

select throws_ok(
    $$insert into blocks (blocker_id, blocked_id) values
        ('b1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001')$$,
    '23514',
    null,
    'no one blocks themselves');

select is(
    (select friend_requests_from from profiles
     where id = 'b1000000-0000-4000-8000-000000000001'),
    'everyone',
    'requests are open to everyone until someone says otherwise');

select ok(
    not has_function_privilege('authenticated',
        'public.have_mutual_friend(uuid, uuid)', 'execute'),
    'the browser cannot ask who knows whom');

select ok(
    not has_table_privilege('authenticated', 'public.blocks', 'select'),
    'the browser cannot read who blocked whom');

select * from finish();
rollback;
