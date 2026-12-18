-- A release known only to its year or quarter is never announced as out
-- on the day IGDB parks it on.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(5);

insert into auth.users (id, email)
values ('00000000-0000-0000-0000-00000000a1a1', 'precision@playrates.test');

insert into public.games (slug, title, release_date, release_precision)
values
    ('precision-day', 'Precision Day', '2031-12-31', 'day'),
    ('precision-year', 'Precision Year', '2031-12-31', 'year'),
    ('precision-quarter', 'Precision Quarter', '2031-12-31', 'quarter'),
    ('precision-unknown', 'Precision Unknown', '2031-12-31', null);

insert into public.game_logs (user_id, game_id, status)
select '00000000-0000-0000-0000-00000000a1a1', id, 'wishlist'
from public.games where slug like 'precision-%';

select is(
    (select array_agg(title order by title)
     from public.wishlist_releases_on('2031-12-31')
     where user_id = '00000000-0000-0000-0000-00000000a1a1'),
    array['Precision Day', 'Precision Unknown'],
    'a release known to the day, or from before precision was kept, is announced');

select ok(
    not exists (select 1 from public.wishlist_releases_on('2031-12-31')
                where title in ('Precision Year', 'Precision Quarter')),
    'a year or a quarter is never announced as out');

select throws_ok(
    $$update public.games set release_precision = 'week'
      where slug = 'precision-day'$$,
    '23514',
    null,
    'only the four precisions are kept');

select ok(
    not has_function_privilege('authenticated',
        'public.wishlist_releases_on(date)', 'execute'),
    'a member cannot call it');

select ok(
    not has_function_privilege('anon',
        'public.wishlist_releases_on(date)', 'execute'),
    'a visitor cannot call it');

select * from finish();
rollback;
