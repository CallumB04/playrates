-- Who is told that a game is out today, and why.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
select ('fd00000' || i || '-0000-4000-8000-000000000001')::uuid, 'gn' || i || '@test.test',
       jsonb_build_object('username', 'gn_' || i), '{"provider":"email"}'
from generate_series(1, 3) i;
create function pg_temp.member(n int) returns uuid language sql as $$
    select id from profiles where username = 'gn_' || n;
$$;
insert into games (slug, title, release_date, release_precision, series_id, has_sexual_content, igdb_rating_count) values
    ('gn-old', 'Old', '2090-01-01', 'day', 990001, false, 5),
    ('gn-new', 'New', '2099-05-05', 'day', 990001, false, 5),
    ('gn-spin', 'Spin-off', '2099-05-05', 'day', 990001, false, 1),
    ('gn-wish', 'Wished', '2099-05-05', 'day', null, false, 0),
    ('gn-month', 'Some time in May', '2099-05-05', 'month', null, false, 0),
    ('gn-adult', 'Adult', '2099-05-05', 'day', 990001, true, 9);
create function pg_temp.log(who int, game text, shelf text, ending text default null)
returns void language sql as $$
    insert into game_logs (user_id, game_id, status, played_status)
    select pg_temp.member(who), id, shelf, ending from games where slug = game::citext;
$$;
create function pg_temp.news(who int) returns setof text language sql as $$
    select about || ' ' || title from game_news_on('2099-05-05')
    where user_id = pg_temp.member(who) order by 1;
$$;

select pg_temp.log(1, 'gn-wish', 'wishlist'), pg_temp.log(1, 'gn-month', 'wishlist'),
       pg_temp.log(1, 'gn-adult', 'wishlist'), pg_temp.log(1, 'gn-old', 'played', 'finished'),
       pg_temp.log(2, 'gn-old', 'played', 'mastered'), pg_temp.log(3, 'gn-old', 'played', 'shelved');
select results_eq('select pg_temp.news(1)', $$values ('wishlist Wished')$$,
    'a wishlisted game with a real date, never an adult one, and no series beside it');
select results_eq('select pg_temp.news(2)', $$values ('series New')$$,
    'the best known of a series they have finished one of');
select is((select finished from game_news_on('2099-05-05') where user_id = pg_temp.member(2)),
    'Old', 'and the one they finished');
select is_empty('select pg_temp.news(3)', 'not a series they gave up on');

insert into notifications (user_id, kind, data, created_at)
select pg_temp.member(2), 'game_out',
       jsonb_build_object('about', 'series', 'gameId', id), '2099-05-02'
from games where slug = 'gn-old';
select is_empty('select pg_temp.news(2)', 'nor two in a week');
update notifications set created_at = '2099-04-20'
where user_id = pg_temp.member(2) and kind = 'game_out';
select isnt_empty('select pg_temp.news(2)', 'but another the week after');
select pg_temp.log(2, 'gn-new', 'backlog'), pg_temp.log(2, 'gn-spin', 'playing');
select is_empty('select pg_temp.news(2)', 'never one they already have');
insert into game_logs (user_id, game_id, status, system_slug)
select pg_temp.member(1), id, 'playing', 'playstation5' from games where slug = 'gn-wish';
select results_eq('select pg_temp.news(1)', $$values ('series New')$$,
    'nor a wish they are already playing');
select ok(not has_function_privilege('authenticated', 'public.game_news_on(date)', 'execute'),
    'not open to the browser');

select * from finish();
rollback;
