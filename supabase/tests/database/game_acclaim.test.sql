-- A year's best ranks a game the critics loved and players know above one
-- with a perfect score from a handful of reviews, and keeps up as either
-- figure changes.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(6);

insert into public.games (slug, title, critic_score, igdb_rating_count)
values ('acclaim-known', 'Acclaim Known', 95, 2000),
       ('acclaim-obscure', 'Acclaim Obscure', 100, 3),
       ('acclaim-unscored', 'Acclaim Unscored', null, 500);

select ok(
    (select acclaim from public.games where slug = 'acclaim-known')
    > (select acclaim from public.games where slug = 'acclaim-obscure'),
    'a known game the critics loved outranks a perfect score few have seen'
);

select is(
    (select acclaim from public.games where slug = 'acclaim-unscored'),
    null,
    'a game without a critic score has no acclaim'
);

update public.games set igdb_rating_count = 5000 where slug = 'acclaim-obscure';
select ok(
    (select acclaim from public.games where slug = 'acclaim-obscure') > 99,
    'acclaim follows the rating count as it grows'
);

update public.games set critic_score = 60 where slug = 'acclaim-unscored';
select ok(
    (select acclaim from public.games where slug = 'acclaim-unscored') is not null,
    'acclaim arrives with a critic score'
);

select ok(
    not has_function_privilege('authenticated', 'public.game_acclaim(integer, integer)', 'execute'),
    'members cannot call game_acclaim'
);
select ok(
    not has_function_privilege('anon', 'public.games_set_acclaim()', 'execute'),
    'visitors cannot call the trigger function'
);

select * from finish();
rollback;
