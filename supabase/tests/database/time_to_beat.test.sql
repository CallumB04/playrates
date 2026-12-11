-- IGDB's times land on the right games, noise stays out, the sort figure
-- waits for three submissions, and nobody but the API can write them.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

insert into public.games (slug, title, igdb_id, release_date, updated_at)
values ('ttb-short', 'TTB Short', 990001, '2015-01-01', '2020-01-01'),
       ('ttb-lone', 'TTB Lone', 990002, '2015-01-01', '2020-01-01'),
       ('ttb-none', 'TTB None', 990003, '2015-01-01', '2020-01-01'),
       ('ttb-endless', 'TTB Endless', 990004, '2015-01-01', '2020-01-01'),
       ('ttb-soon', 'TTB Soon', 990005, current_date + 30, '2020-01-01');

select is(
    public.set_games_time_to_beat('[
        {"igdb_id": 990001, "hastily": 3600, "normally": 7200, "completely": 0, "count": 5},
        {"igdb_id": 990002, "hastily": null, "normally": 36000, "completely": 72000, "count": 1},
        {"igdb_id": 990004, "hastily": 36000, "normally": 3600000, "completely": 2000000, "count": 20},
        {"igdb_id": 990005, "hastily": 3600, "normally": 7200, "completely": 9000, "count": 9},
        {"igdb_id": 123456789, "normally": 100, "count": 9}
    ]'::jsonb),
    3,
    'writes the games it knows, skipping an IGDB id it has never seen and a game not out yet');

select is(
    (select array[time_to_beat_hastily, time_to_beat_normally,
                  time_to_beat_completely, time_to_beat_count, time_to_beat_sort]
     from public.games where slug = 'ttb-short'),
    array[3600, 7200, null, 5, 7200],
    'keeps each time, reads a zero as no answer, and sorts by the middle one');

select is(
    (select time_to_beat_sort from public.games where slug = 'ttb-lone'),
    null,
    'a single submission is shown but not sorted by');

select is(
    (select time_to_beat_normally from public.games where slug = 'ttb-none'),
    null,
    'leaves a game IGDB had nothing for alone');

select is(
    (select array[time_to_beat_hastily, time_to_beat_normally,
                  time_to_beat_completely, time_to_beat_sort]
     from public.games where slug = 'ttb-endless'),
    array[36000, null, null, null],
    'drops a time past 200 hours, or 500 to 100%, and so does not sort by it');

select is(
    (select array[time_to_beat_normally, time_to_beat_count, time_to_beat_sort]
     from public.games where slug = 'ttb-soon'),
    array[null, null, null]::int[],
    'gives a game that is not out yet no times at all');

select is(
    (select updated_at from public.games where slug = 'ttb-short'),
    '2020-01-01'::timestamptz,
    'does not mark the game page as changed');

select is(
    public.set_games_time_to_beat(
        '[{"igdb_id": 990001, "hastily": 3600, "normally": 7200, "completely": 0, "count": 5}]'::jsonb),
    0,
    'counts nothing when nothing changed');

select is(
    public.set_games_time_to_beat(
        '[{"igdb_id": 990005, "hastily": 3600, "normally": 7200, "count": 9}]'::jsonb),
    0,
    'counts nothing for a game not out yet that already has none');

select ok(
    not has_function_privilege('authenticated',
        'public.set_games_time_to_beat(jsonb)', 'execute'),
    'a member cannot write times');

select ok(
    not has_function_privilege('anon',
        'public.set_games_time_to_beat(jsonb)', 'execute'),
    'a visitor cannot write times');

select public.mark_games_time_to_beat_checked(
    array[(select id from public.games where slug = 'ttb-none')]);

select ok(
    (select time_to_beat_checked_at is not null
       and updated_at = '2020-01-01'::timestamptz
     from public.games where slug = 'ttb-none'),
    'marks a game as asked about, without marking its page as changed');

select is(
    (select time_to_beat_checked_at from public.games where slug = 'ttb-lone'),
    null,
    'marks only the games it is given');

select ok(
    not has_function_privilege('authenticated',
        'public.mark_games_time_to_beat_checked(bigint[])', 'execute'),
    'a member cannot mark games as asked about');

select * from finish();
rollback;
