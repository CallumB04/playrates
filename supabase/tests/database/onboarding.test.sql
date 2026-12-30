-- The new onboarding: what's kept, who's shown online, and that nothing it
-- offers is wrong for a 13-year-old.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
select ('f' || n || '000000-0000-4000-8000-00000000000' || n)::uuid, 'f' || n || '@test.test',
       jsonb_build_object('username', 'onb_' || n), '{"provider":"email"}', now()
from generate_series(1, 2) n;
create temp table who on commit drop as
    select username::text as name, id from public.profiles where username::text like 'onb\_%';
create temp table me on commit drop as select id from who where name = 'onb_1';

select is((select profile_visibility::text from profiles where id = (select id from me)), 'friends',
    'a new profile is open to friends until they choose');
select ok((select hide_online and online_to_friends from profiles where id = (select id from me)),
    'and shows online to friends alone');

select is((select (save_onboarding((select id from me), 'played', 'played', null, 'phone')).step), 'played', 'the step is kept');
select save_onboarding((select id from me), 'new', 'genres', array['cosy'], 'computer');
select save_onboarding((select id from me), null, 'finish', null, null);
select results_eq(
    $$select aim, first_aim, step, genres, device, finished_at is not null from onboardings where user_id = (select id from me)$$,
    $$values ('new', 'played', 'finish', array['cosy'], 'phone', true)$$,
    'the last answer is kept beside the first, and the device they started on');
select throws_ok($$select save_onboarding((select id from me), 'win', null, null, null)$$, '23514', null,
    'an answer it doesn''t know is refused');
select lives_ok($$insert into welcome_events (user_id, step, action, detail) select id, 'import', 'open', 'steam' from me$$,
    'an import says which it was');
select throws_ok($$insert into welcome_events (user_id, step, action, detail) select id, 'import', 'open', 'epic' from me$$,
    '23514', null, 'and only one we have');

insert into games (igdb_id, title, slug, cover_url, esrb_rating, critic_score, igdb_rating_count, release_date, genre_slugs, has_sexual_content)
values
    (990000001, 'Fit', 'onb-fit', 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg', 'Teen', 90, 100000, current_date - 100, array['puzzle'], false),
    (990000002, 'Mature', 'onb-mature', 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg', 'Mature', 95, 100000, current_date - 100, array['puzzle'], false),
    (990000003, 'Unrated', 'onb-unrated', 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg', null, 95, 100000, current_date - 100, array['puzzle'], false),
    (990000004, 'Adult', 'onb-adult', 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg', 'Teen', 95, 100000, current_date - 100, array['puzzle'], true),
    (990000005, 'Soon', 'onb-soon', 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg', 'Everyone', null, null, current_date + 100, array['puzzle'], false);
select ok(refresh_welcome_games() > 0, 'the lists are prepared');
create temp table offered on commit drop as
    select w.*, g.slug from welcome_games w join games g on g.id = w.game_id where g.slug like 'onb-%';
select set_eq('select distinct slug from offered', array['onb-fit', 'onb-soon'],
    'nothing for adults, and nothing nobody has rated');
select set_eq($$select list from offered where slug = 'onb-fit'$$, array['played', 'backlog', 'wishlist'],
    'a well-known one is on every list');
select is((select kind from offered where slug = 'onb-soon'), 'upcoming', 'one to come is only something to wish for');
select ok(not exists (select 1 from welcome_games w join games g on g.id = w.game_id
                      where g.has_sexual_content or g.esrb_rating in ('Mature', 'Adults Only') or g.pegi_rating in ('16', '18')),
    'and that holds for the whole catalogue');
select is((select count(*)::int from welcome_list('wishlist', array['puzzle', 'rpg'], 5, 0)),
    (select least(5, count(distinct game_id))::int from welcome_games where list = 'wishlist' and genre in ('puzzle', 'rpg')),
    'a list comes a page at a time');
select is((select count(*) from welcome_list('wishlist', array['puzzle', 'rpg'], 60, 0)),
    (select count(distinct game_id) from welcome_list('wishlist', array['puzzle', 'rpg'], 60, 0)),
    'with no game in it twice');

select ok(not has_table_privilege('authenticated', 'onboardings', 'select')
    and not has_table_privilege('anon', 'onboardings', 'select')
    and not has_table_privilege('authenticated', 'welcome_games', 'select'),
    'members can''t read the answers');
select ok(not has_function_privilege('authenticated', 'save_onboarding(uuid, text, text, text[], text)', 'execute')
    and not has_function_privilege('authenticated', 'refresh_welcome_games()', 'execute')
    and not has_function_privilege('anon', 'welcome_list(text, text[], int, int)', 'execute'),
    'nor call any of it');
delete from auth.users where id = (select id from me);
select is((select count(*)::int from onboardings where user_id = (select id from me)), 0, 'the answers go with the account');

select * from finish();
rollback;
