-- Time to beat sorts by the main story, or the time with extras without one,
-- and the old figures stay for the code that came before.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data)
values ('e2000000-0000-4000-8000-000000000001', 'm@test.test', '{"username":"main_story_a"}');
insert into public.games (slug, title, time_to_beat_hastily, time_to_beat_normally)
values ('main-story', 'Main Story', 3600, 7200);
insert into public.game_logs (user_id, game_id, status)
select 'e2000000-0000-4000-8000-000000000001', id, 'backlog'
from public.games where slug = 'main-story';

select is(
    (select array[game_main_story_time, game_time_to_beat]
     from public.game_log_rollups
     where user_id = 'e2000000-0000-4000-8000-000000000001'),
    array[3600, 7200],
    'gives the main story time beside the one with extras');

update public.games set time_to_beat_hastily = null where slug = 'main-story';
select is(
    (select game_main_story_time from public.game_log_rollups
     where user_id = 'e2000000-0000-4000-8000-000000000001'),
    7200,
    'a shelf falls back to the time with extras');

insert into public.games (slug, title, igdb_id, release_date)
values ('msort-both', 'MS Both', 990011, '2015-01-01'),
       ('msort-extras', 'MS Extras', 990012, '2015-01-01'),
       ('msort-endless', 'MS Endless', 990013, '2015-01-01'),
       ('msort-lone', 'MS Lone', 990014, '2015-01-01');
select public.set_games_time_to_beat('[
    {"igdb_id": 990011, "hastily": 3600, "normally": 7200, "count": 3},
    {"igdb_id": 990012, "hastily": null, "normally": 7200, "count": 3},
    {"igdb_id": 990013, "hastily": 3600, "normally": 3600000, "count": 9},
    {"igdb_id": 990014, "hastily": 3600, "normally": 7200, "count": 2}
]'::jsonb);
select results_eq(
    $$select slug::text, time_to_beat_main_sort from public.games
      where slug like 'msort-%' order by slug$$,
    $$values ('msort-both', 3600), ('msort-endless', null), ('msort-extras', 7200),
             ('msort-lone', null)$$,
    'the library figure falls back too, and leaves out endless games and lone answers');
select is(
    (select time_to_beat_sort from public.games where slug = 'msort-both'), 7200,
    'the older library figure is still written');

update public.games set time_to_beat_main_sort = null where slug = 'msort-both';
select is(
    public.set_games_time_to_beat(
        '[{"igdb_id": 990011, "hastily": 3600, "normally": 7200, "count": 3}]'::jsonb),
    1,
    'a game still missing the figure gets it, its times unchanged');

select ok(
    not has_function_privilege('authenticated',
        'public.set_games_time_to_beat(jsonb)', 'execute'),
    'a member cannot write times');

select ok(
    not has_table_privilege('authenticated', 'public.game_log_rollups', 'select')
    and not has_table_privilege('anon', 'public.game_log_rollups', 'select'),
    'only the API can read the view');

select * from finish();
rollback;
