-- Wrapped counts a log in the year it was started or finished, keeps adult games out
-- unless asked, and is the API's alone to call. 2031, so a seeded local
-- database has no one else in the year.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(42);

insert into auth.users (id, email, raw_user_meta_data) values
    ('c2100000-0000-4000-8000-000000000001', 'wr1@test.test', '{"username":"wr_one"}'),
    ('c2200000-0000-4000-8000-000000000002', 'wr2@test.test', '{"username":"wr_two"}'),
    ('c2300000-0000-4000-8000-000000000003', 'wr3@test.test', '{"username":"wr_three"}'),
    ('c2400000-0000-4000-8000-000000000004', 'wr4@test.test', '{"username":"wr_four"}'),
    ('c2500000-0000-4000-8000-000000000005', 'wr5@test.test', '{"username":"wr_five"}');

insert into platforms (slug, display_name, sort_order)
values ('wrfam', 'Wrapped family', 990) on conflict do nothing;
insert into platform_systems (slug, platform_slug, display_name, sort_order)
values ('wr-a', 'wrfam', 'Wrapped A', 1), ('wr-b', 'wrfam', 'Wrapped B', 2)
on conflict do nothing;
insert into genres (slug, name) values ('wr-rpg', 'Wrapped RPG'), ('wr-race', 'Wrapped Racing')
on conflict do nothing;

insert into games (id, slug, title, cover_url, box_art_url, has_sexual_content)
overriding system value
values
    (990201, 'wr-first', 'WR First', 'https://x.test/1.jpg', null, false),
    (990202, 'wr-second', 'WR Second', null, 'https://x.test/2-box.jpg', false),
    (990203, 'wr-started', 'WR Started', null, null, false),
    (990204, 'wr-old', 'WR Old', null, null, false),
    (990205, 'wr-adult', 'WR Adult', null, null, true),
    (990206, 'wr-shelf', 'WR Shelf', null, null, false),
    (990207, 'wr-feb', 'WR Feb', null, null, false),
    (990208, 'wr-aug', 'WR Aug', null, null, false);

insert into game_genres (game_id, genre_slug) values
    (990201, 'wr-rpg'), (990202, 'wr-rpg'), (990203, 'wr-race');

insert into game_logs (user_id, game_id, status, played_status, rating, hours_played,
                       start_date, finish_date, system_slug, created_at)
values
    -- Member one: two finished, one started, one shelved this year with no
    -- dates, an old finish edited this year, and an adult game.
    ('c2100000-0000-4000-8000-000000000001', 990201, 'played', 'finished', 9, 10,
     '2031-03-01', '2031-03-10', 'wr-a', '2030-01-01'),
    ('c2100000-0000-4000-8000-000000000001', 990202, 'played', 'mastered', 9, 20,
     null, '2031-11-02', 'wr-b', '2030-01-01'),
    ('c2100000-0000-4000-8000-000000000001', 990203, 'playing', null, 7, 5,
     '2031-03-05', null, 'wr-a', '2030-01-01'),
    ('c2100000-0000-4000-8000-000000000001', 990204, 'played', 'finished', 8, 300,
     null, '2019-01-01', 'wr-a', '2031-06-01'),
    ('c2100000-0000-4000-8000-000000000001', 990205, 'played', 'finished', 10, 100,
     null, '2031-05-01', 'wr-b', '2030-01-01'),
    ('c2100000-0000-4000-8000-000000000001', 990206, 'backlog', null, null, null,
     null, null, null, '2031-07-01'),
    -- Member two: a February, a May and an August, tied.
    ('c2200000-0000-4000-8000-000000000002', 990207, 'playing', null, null, 5,
     '2031-08-01', null, null, '2030-01-01'),
    ('c2200000-0000-4000-8000-000000000002', 990208, 'playing', null, null, null,
     '2031-02-01', null, null, '2030-01-01'),
    ('c2200000-0000-4000-8000-000000000002', 990203, 'playing', null, null, null,
     '2031-05-01', null, null, '2030-01-01'),
    -- Member three: more hours than member one without the adult game.
    ('c2300000-0000-4000-8000-000000000003', 990201, 'playing', null, null, 50,
     '2031-04-01', null, null, '2030-01-01'),
    -- Member five: begun the year before and finished in it, begun in it and
    -- finished the year after, one still going, and hundreds of hours
    -- only logged in it.
    ('c2500000-0000-4000-8000-000000000005', 990201, 'played', 'finished', null, 2,
     '2030-12-20', '2031-01-04', null, '2030-01-01'),
    ('c2500000-0000-4000-8000-000000000005', 990202, 'played', 'finished', null, 3,
     '2031-12-20', '2032-01-04', null, '2030-01-01'),
    ('c2500000-0000-4000-8000-000000000005', 990207, 'playing', null, null, null,
     '2031-01-05', null, null, '2030-01-01'),
    ('c2500000-0000-4000-8000-000000000005', 990203, 'playing', null, null, 900,
     null, null, null, '2031-06-01');
-- Member four started a game and has no hours, so isn't compared.
insert into game_logs (user_id, game_id, status, start_date)
values ('c2400000-0000-4000-8000-000000000004', 990206, 'playing', '2031-09-01');

create temporary table w as
select user_wrapped('c2100000-0000-4000-8000-000000000001', 2031, false) as j,
       user_wrapped('c2100000-0000-4000-8000-000000000001', 2031, true) as adult,
       user_wrapped('c2200000-0000-4000-8000-000000000002', 2031, false) as two,
       user_wrapped('c2400000-0000-4000-8000-000000000004', 2031, false) as four,
       user_wrapped('c2500000-0000-4000-8000-000000000005', 2031, false) as five;

select is((select (j->>'gamesLogged')::int from w), 3,
    'counts games started or finished in the year, not one only logged in it');
select is((select (j->>'gamesFinished')::int from w), 2,
    'counts finished and mastered games');
select is((select (j->>'hoursPlayed')::numeric from w), 35.0,
    'adds up the year''s hours only');
select is((select j->'months' from w), '[0,0,2,0,0,0,0,0,0,0,1,0]'::jsonb,
    'counts games by the month they were played');
select is((select (j->>'busiestMonth')::int from w), 3, 'finds the busiest month');
select is((select (two->>'busiestMonth')::int from w), 2,
    'gives a tied busiest month to the earlier');
select is((select j->'topRated'->0->>'title' from w), 'WR Second',
    'breaks a tied rating by hours');
select is((select jsonb_array_length(j->'topRated') from w), 3,
    'rates only the games with a rating');
select is((select j->'topPlatform' from w),
    '{"slug":"wr-a","name":"Wrapped A","games":2}'::jsonb,
    'names the system with the most games');
select is((select j->'topGenre'->>'slug' from w), 'wr-rpg',
    'names the genre with the most games');
select is((select j->'longest'->>'title' from w), 'WR Second',
    'finds the game with the most hours');
select is((select j->'firstFinished'->>'title' from w), 'WR First',
    'finds the first game finished');
select is((select j->'lastFinished'->>'box_art_url' from w), 'https://x.test/2-box.jpg',
    'finds the last game finished, with its box art');
select is((select j->'firstFinished'->>'started_on' from w), '2031-03-01',
    'says when the first game finished was started');
select is((select j->'lastFinished'->>'finished_on' from w), '2031-11-02',
    'says when the last game was finished');

select ok((select not (j::text like '%WR Adult%') from w),
    'leaves an adult game out unless asked');
select is((select (adult->>'gamesFinished')::int from w), 3,
    'counts an adult game when asked');

select is((select (j->>'hoursBeat')::int from w), 50,
    'beats the share of members with hours who played fewer');
select is((select (j->>'hoursCompared')::int from w), 4,
    'compares only members with hours in the year');
select is((select (adult->>'hoursBeat')::int from w), 75,
    'compares like for like when adult games count');
select ok((select (four->'hoursBeat') = 'null'::jsonb and four->'longest' = 'null'::jsonb from w),
    'says nothing about hours to a member without any');

select is((select jsonb_array_length(j->'played') from w), 3,
    'lists every game of the year, adult ones left out');
select is((select (j->'played'->0) - 'cover_url' - 'box_art_url' from w),
    '{"id": 990202, "title": "WR Second", "hours": 20, "rating": 9.00,
      "finished": true, "months": [11], "systems": ["wr-b"], "genres": ["wr-rpg"]}'::jsonb,
    'lists them most hours first, with their months, consoles and genres');

select is((select five->'longest'->>'title' from w), 'WR Second',
    'with enough games dated, one with no dates never counts, whatever its hours');
select is((select five->'months' from w), '[2,0,0,0,0,0,0,0,0,0,0,1]'::jsonb,
    'counts a game by whichever date falls in the year');
select is((select (five->>'gamesFinished')::int from w), 1,
    'a finish the year after is not this year''s');
select is((select five->'lastFinished'->>'title' from w), 'WR First',
    'nor its last finished game');

-- Member six has nothing dated in the year: three undated games logged in
-- it, and four that still don't count.
insert into auth.users (id, email, raw_user_meta_data) values
    ('c2600000-0000-4000-8000-000000000006', 'wr6@test.test', '{"username":"wr_six"}');
insert into game_logs (user_id, game_id, status, played_status, hours_played, finish_date, created_at)
values
    ('c2600000-0000-4000-8000-000000000006', 990201, 'played', 'finished', 400, null, '2031-10-05'),
    ('c2600000-0000-4000-8000-000000000006', 990202, 'playing', null, 100, null, '2031-10-06'),
    ('c2600000-0000-4000-8000-000000000006', 990205, 'played', 'finished', 9, null, '2031-10-06'),
    ('c2600000-0000-4000-8000-000000000006', 990203, 'played', 'finished', 7, '2019-01-01', '2031-10-06'),
    ('c2600000-0000-4000-8000-000000000006', 990206, 'backlog', null, null, null, '2031-10-06'),
    ('c2600000-0000-4000-8000-000000000006', 990207, 'wishlist', null, null, null, '2031-10-06'),
    ('c2600000-0000-4000-8000-000000000006', 990208, 'played', null, 5, null, '2030-10-06');
create temporary table six as
select user_wrapped('c2600000-0000-4000-8000-000000000006', 2031, false) as j,
       user_wrapped('c2600000-0000-4000-8000-000000000006', 2031, true) as adult,
       user_wrapped('c2100000-0000-4000-8000-000000000001', 2031, false) as one;

select is((select (j->>'gamesLogged')::int from six), 2,
    'with nothing dated in the year, counts the undated played games logged in it');
select is((select (adult->>'gamesLogged')::int from six), 3,
    'and an adult one of those only when asked');
select is((select (j->>'gamesFinished')::int from six), 1, 'counts their finishes');
select is((select j->'months' from six), '[0,0,0,0,0,0,0,0,0,2,0,0]'::jsonb,
    'by the month they were logged');
select ok((select j->'busiestMonth' = 'null'::jsonb from six),
    'but calls none the busiest, as that''s when they filled in their shelf');
select ok((select j->'hoursBeat' = 'null'::jsonb from six),
    'compares no hours that may be a lifetime''s');
select is((select (one->>'hoursCompared')::int from six), 4,
    'nor puts them in anyone else''s comparison');
select ok(
    not has_function_privilege('authenticated', 'public.wrapped_by_logged(uuid, int, boolean)', 'execute')
    and not has_function_privilege('anon', 'public.wrapped_by_logged(uuid, int, boolean)', 'execute'),
    'the browser cannot ask which rule a member goes by');
select ok(
    not has_function_privilege('authenticated',
        'public.wrapped_logged_on(text, date, date, timestamptz, int)', 'execute'),
    'nor call the rule itself');
select ok((select j->'firstStarted' = 'null'::jsonb and j->'lastFinished' = 'null'::jsonb from six),
    'gives no start or finish it was never told');

-- Two dated in the year is one short of a Wrapped, so the undated join them.
insert into game_logs (user_id, game_id, status, played_status, start_date, finish_date, created_at, system_slug)
values
    ('c2600000-0000-4000-8000-000000000006', 990204, 'played', 'finished', '2031-02-01', '2031-03-01', '2031-10-06', null),
    ('c2600000-0000-4000-8000-000000000006', 990208, 'playing', null, '2031-04-01', null, '2031-10-06', 'wr-a');
create temporary table few as
select user_wrapped('c2600000-0000-4000-8000-000000000006', 2031, false) as j;
select is((select (j->>'gamesLogged')::int from few), 4,
    'with too few dated for a Wrapped, counts the undated beside them');
select is((select j->'months' from few), '[0,0,1,1,0,0,0,0,0,2,0,0]'::jsonb,
    'the dated by their own dates');
select is((select j->'firstFinished'->>'finished_on' from few), '2031-03-01',
    'and names the finish it was told of');

insert into game_logs (user_id, game_id, status, start_date, created_at, system_slug)
values ('c2600000-0000-4000-8000-000000000006', 990203, 'playing', '2031-05-01', '2031-10-06', 'wr-a');
select is(
    (select (user_wrapped('c2600000-0000-4000-8000-000000000006', 2031, false)->>'gamesLogged')::int),
    3, 'a third dated is enough to go by dates alone');

select ok(
    not has_function_privilege('authenticated',
        'public.user_wrapped(uuid, int, boolean)', 'execute')
    and not has_function_privilege('anon',
        'public.user_wrapped(uuid, int, boolean)', 'execute'),
    'the browser cannot call it');

select * from finish();
rollback;
