-- Tier lists: a list's kind, each game's tier, and the two calls that
-- write them.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data)
values ('f2000000-0000-4000-8000-000000000001', 'f2@test.test', '{}');

insert into games (id, slug, title)
overriding system value
values (990001, 'tier-one', 'Tier One'),
       (990002, 'tier-two', 'Tier Two'),
       (990003, 'tier-three', 'Tier Three')
on conflict do nothing;

insert into game_lists (id, user_id, name, kind)
overriding system value
values (990001, 'f2000000-0000-4000-8000-000000000001', 'Tiers', 'tier');

select is(
    (select kind from game_list_cards where id = 990001), 'tier',
    'the card carries the kind');

select throws_ok(
    $$insert into game_lists (user_id, name, kind)
      values ('f2000000-0000-4000-8000-000000000001', 'Odd', 'bracket')$$,
    '23514', null, 'a kind not on the list is refused');

select set_game_list_tiers(990001,
    array[990001, 990002, 990003]::bigint[], array['s', 'c', null]::text[]);

select results_eq(
    $$select game_id::int, position, tier from game_list_items
      where list_id = 990001 order by position$$,
    $$values (990001, 0, 's'::text), (990002, 1, 'c'::text), (990003, 2, null::text)$$,
    'games go in their tiers, in the order given');

select throws_ok(
    $$select set_game_list_tiers(990001, array[990001]::bigint[], array['e']::text[])$$,
    '23514', null, 'a tier not on the list is refused');

update game_list_items set added_at = '2026-01-01' where list_id = 990001;
select set_game_list_tiers(990001,
    array[990002, 990001]::bigint[], array['a', 'a']::text[]);

select results_eq(
    $$select game_id::int, tier, added_at = '2026-01-01'::timestamptz
      from game_list_items where list_id = 990001 order by position$$,
    $$values (990002, 'a'::text, true), (990001, 'a'::text, true)$$,
    'moving games keeps when they were added, and drops one left out');

select set_game_list_items(990001, array[990001, 990002]::bigint[]);

select results_eq(
    $$select game_id::int, tier from game_list_items
      where list_id = 990001 order by position$$,
    $$values (990001, 'a'::text), (990002, 'a'::text)$$,
    'the older reorder keeps each game''s tier');

select is(
    (select kind from game_lists where ranked and kind <> 'ranked' limit 1),
    null, 'every ranked list from before reads as ranked');

select ok(
    not has_function_privilege('authenticated',
        'public.set_game_list_tiers(bigint, bigint[], text[])', 'execute'),
    'the browser can''t set tiers directly');

select ok(
    not has_function_privilege('anon',
        'public.set_game_list_tiers(bigint, bigint[], text[])', 'execute'),
    'nor can a signed-out visitor');

select * from finish();
rollback;
