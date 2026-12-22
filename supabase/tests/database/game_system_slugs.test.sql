-- Each game's copy of its system slugs, which the library's console filter
-- reads, follows game_systems; the console count matches it.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

insert into public.platforms (slug, display_name)
values ('sys-family', 'Sys Family') on conflict do nothing;
insert into public.platform_systems (slug, display_name, platform_slug)
values ('sys-one', 'Sys One', 'sys-family'),
       ('sys-two', 'Sys Two', 'sys-family')
on conflict do nothing;
insert into public.games (slug, title, has_sexual_content)
values ('sys-game', 'Sys Game', false),
       ('sys-adult', 'Sys Adult', true);

insert into public.game_systems (game_id, system_slug)
select id, s from public.games, unnest(array['sys-two', 'sys-one']) s
where slug = 'sys-game';
select is(
    (select system_slugs from public.games where slug = 'sys-game'),
    array['sys-one', 'sys-two'],
    'adding systems copies them onto the game, in order');

delete from public.game_systems
where system_slug = 'sys-two'
  and game_id = (select id from public.games where slug = 'sys-game');
select is(
    (select system_slugs from public.games where slug = 'sys-game'),
    array['sys-one'],
    'removing a system takes it off the game');

insert into public.game_systems (game_id, system_slug)
select id, 'sys-one' from public.games where slug = 'sys-adult';

select is(
    public.count_system_games('sys-one', null, false),
    1::bigint,
    'counts a console, leaving out explicit games for someone who has them off');
select is(
    public.count_system_games('sys-one', null, true),
    2::bigint,
    'counts them for someone who has them on');
select is(
    public.count_system_games('sys-two', null, true),
    0::bigint,
    'counts nothing on a console no game is on');
select is(
    public.count_system_games('it''s', null, true),
    0::bigint,
    'takes a quote in a slug as text, not as SQL');
select ok(
    not has_function_privilege('authenticated',
        'public.count_system_games(text, text, boolean, date, date)', 'execute'),
    'the count is not callable from the browser');

select * from finish();
rollback;
