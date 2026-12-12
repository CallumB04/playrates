-- The library's total when a filter has several values: any of them.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

insert into platforms (slug, display_name, sort_order)
values ('anyfam', 'Any family', 990) on conflict do nothing;
insert into platform_systems (slug, platform_slug, display_name, sort_order)
values ('any-a', 'anyfam', 'Any A', 1), ('any-b', 'anyfam', 'Any B', 2)
on conflict do nothing;
insert into genres (slug, name) values ('any-g1', 'G1'), ('any-g2', 'G2')
on conflict do nothing;
insert into games (id, slug, title)
overriding system value
values (990101, 'any-one', 'Any One'), (990102, 'any-two', 'Any Two'),
       (990103, 'any-three', 'Any Three');
insert into game_systems (game_id, system_slug)
values (990101, 'any-a'), (990102, 'any-b'), (990101, 'any-b');
insert into game_genres (game_id, genre_slug)
values (990101, 'any-g1'), (990103, 'any-g2');

select is(
    count_games_in_any(null, array['any-a', 'any-b'], null, true),
    2::bigint, 'two consoles count a game on both once');

select is(
    count_games_in_any(null, null, array['any-g1', 'any-g2'], true),
    2::bigint, 'two genres count games in either');

select is(
    count_games_in_any(null, array['any-a', 'any-b'], array['any-g1'], true),
    1::bigint, 'consoles and genres together narrow each other');

select ok(
    not has_function_privilege('authenticated',
        'public.count_games_in_any(text, text[], text[], boolean, date, date)', 'execute'),
    'the browser can''t call it');

select * from finish();
rollback;
