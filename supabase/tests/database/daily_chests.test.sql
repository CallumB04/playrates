-- The daily chest: one opening a day, paid once, and kept a while.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data)
values ('f3000000-0000-4000-8000-000000000001', 'f3@test.test', '{}');

select results_eq(
    $$select day, step::int, tokens::int, fresh
      from open_daily_chest('f3000000-0000-4000-8000-000000000001',
                            '2026-12-12', 2::smallint, 3::smallint)$$,
    $$values ('2026-12-12'::date, 2, 3, true)$$,
    'the first opening of a day is fresh');

select results_eq(
    $$select day, step::int, tokens::int, fresh
      from open_daily_chest('f3000000-0000-4000-8000-000000000001',
                            '2026-12-12', 5::smallint, 7::smallint)$$,
    $$values ('2026-12-12'::date, 2, 3, false)$$,
    'a second opening hands back the first, unchanged');

select is(
    (select sum(amount)::int from token_events
     where user_id = 'f3000000-0000-4000-8000-000000000001' and source = 'chest'),
    3, 'it pays once');

select is(
    (select tokens from profiles where id = 'f3000000-0000-4000-8000-000000000001'),
    3, 'the profile''s total takes it in');

select throws_ok(
    $$select * from open_daily_chest('f3000000-0000-4000-8000-000000000001',
                                     '2026-12-13', 6::smallint, 3::smallint)$$,
    '23514', null, 'a step past five is refused');

insert into daily_chests (user_id, day, step, tokens)
values ('f3000000-0000-4000-8000-000000000001', current_date - 61, 1, 1);
select prune_old_rows();
select is(
    (select count(*)::int from daily_chests
     where user_id = 'f3000000-0000-4000-8000-000000000001'),
    1, 'chests over 60 days old are pruned, the rest kept');

select ok(
    not has_function_privilege('authenticated',
        'public.open_daily_chest(uuid, date, smallint, smallint)', 'execute'),
    'the browser can''t open a chest directly');

select ok(
    not has_function_privilege('anon',
        'public.open_daily_chest(uuid, date, smallint, smallint)', 'execute'),
    'nor can a signed-out visitor');

select * from finish();
rollback;
