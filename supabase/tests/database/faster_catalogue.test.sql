-- Search from the best known games down, its quick stand-in, and the kept
-- totals of the plain lists.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(24);

insert into games (id, slug, title, alt_names, igdb_rating_count, has_sexual_content, release_date)
overriding system value
values
    (990501, 'fc-odyssey', 'Super Qzario Odyssey', '{}', 900000, false, '2017-10-27'),
    (990502, 'fc-egg', 'Egg Catch', array['Qzario'], null, false, '1990-01-01'),
    (990503, 'fc-qzario', 'Qzario', '{}', 1, false, null),
    (990504, 'fc-adult', 'Qzario After Dark', '{}', 950000, true, '2020-01-01'),
    (990505, 'fc-craft', 'Qinezraft: Java Edition', '{}', 900000, false, current_date + 30),
    (990506, 'fc-the', 'Qzx The Game', '{}', 990000, false, '2001-01-01'),
    (990507, 'fc-mid', 'Prefixqzariosuffix', '{}', 800000, false, '2001-01-01'),
    (990508, 'fc-zq', 'Zq', '{}', null, false, '2001-01-01');

select results_eq(
    $$select id, tier from search_games('qzario', 4, false)$$,
    $$values (990503::bigint, 0::smallint), (990501, 1::smallint),
             (990502, 0::smallint), (990507, 2::smallint)$$,
    'the title, then the best known, then the middle of a word');
select results_eq(
    $$select id from search_games('qzario', 2, false)$$,
    $$values (990503::bigint), (990501)$$,
    'a shorter list is the start of the longer one');
select results_eq(
    $$select id from search_games('qzario', 3, true)$$,
    $$values (990503::bigint), (990504), (990501)$$,
    'an adult game only for those who asked');
select is(
    (select count(*) from search_games('qzario', 50, false)),
    (select count(distinct id) from search_games('qzario', 50, false)),
    'no game twice');
select is(
    (select id from search_games('zq', 8, false) limit 1),
    990508::bigint, 'finds a two-letter title nobody has rated');
select is(
    (select id from search_games('qzx', 8, false) limit 1),
    990506::bigint, 'finds three letters from the best known games');
select is(
    (select id from search_games('qinzraft', 8, false) limit 1),
    990505::bigint, 'finds one long word with a letter missing');
select is(
    (select count(*) from search_games('%%%', 8, false)),
    0::bigint, 'a wildcard typed is only a character');

select results_eq(
    $$select ord, id, tier from match_game_titles(array['Nope zzqq', 'QZARIO'], false)$$,
    $$values (2, 990503::bigint, 0::smallint)$$,
    'a title is matched to the game called just that');
select results_eq(
    $$select id, tier from match_game_titles(array['Egg Catch'], false)$$,
    $$values (990502::bigint, 0::smallint)$$,
    'or to a little-known one');

select results_eq(
    $$select id from search_games_quick('qzario', 8, false)$$,
    $$values (990503::bigint), (990501)$$,
    'the quick search gives the title and the well known');
select is(
    (select count(*) from search_games_quick('qzario', 8, false) where id = 990504),
    0::bigint, 'the quick search keeps adult games out');
select is_empty(
    $$select * from search_games_quick('!!', 8, false)$$,
    'the quick search finds nothing for punctuation');

insert into genres (slug, name) values ('fc-genre', 'FC') on conflict do nothing;
insert into game_genres (game_id, genre_slug)
values (990501, 'fc-genre'), (990504, 'fc-genre'), (990505, 'fc-genre');

select is_empty(
    $$select * from catalogue_total(null, '{}', array['fc-genre'], 'any', false)$$,
    'no total is made up for a list never counted');
select is(
    recount_catalogue_total(null, '{}', array['fc-genre'], 'any', false),
    2::bigint, 'a recount leaves adult games out');
select results_eq(
    $$select * from catalogue_total(null, '{}', array['fc-genre'], 'any', false)$$,
    $$values (2::bigint, false)$$, 'and is kept');
select is(
    recount_catalogue_total(null, '{}', array['fc-made-up'], 'any', false),
    0::bigint, 'a genre that isn''t one counts nothing');
select is_empty(
    $$select * from catalogue_total(null, '{}', array['fc-made-up'], 'any', false)$$,
    'and leaves nothing behind');

update catalogue_totals set counted_at = now() - interval '2 days', total = 9;
select results_eq(
    $$select * from catalogue_total(null, '{}', array['fc-genre'], 'any', false)$$,
    $$values (9::bigint, true)$$, 'an old total is given, and said to be old');

select refresh_catalogue_totals('all'), refresh_catalogue_totals('genre');
select results_eq(
    $$select w, (select total from catalogue_total(null, '{}', array['fc-genre'], w, a))
      from (values ('any', true), ('released', true), ('upcoming', false)) v (w, a)$$,
    $$values ('any', 3::bigint), ('released', 2), ('upcoming', 1)$$,
    'the daily count agrees with one at a time');
select is(
    (select total from catalogue_total(null, '{}', '{}', 'any', true)),
    (select count(*) from games), 'and with the whole catalogue');

select ok(
    not has_table_privilege('anon', 'public.catalogue_totals', 'select')
    and not has_table_privilege('authenticated', 'public.catalogue_totals', 'select'),
    'the browser can''t read the totals');
select ok(
    not has_function_privilege('authenticated', f, 'execute')
    and not has_function_privilege('anon', f, 'execute'),
    'nor call ' || f)
from unnest(array[
    'public.search_games_quick(text, int, boolean)',
    'public.recount_catalogue_total(text, text[], text[], text, boolean)']) as f;

select * from finish();
rollback;
