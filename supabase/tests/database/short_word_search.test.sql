-- Searches made of short words, which used to read every game: found as the
-- words run together, and by a game's two-letter names.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

insert into games (id, slug, title, alt_names, igdb_rating_count)
overriding system value
values
    (990401, 'sws-csgo', 'Zyx Counter: Global Offensive',
        array['CS:GO', 'CS', 'Контр'], 900000),
    (990402, 'sws-gta', 'Zyx Grand Theft V', array['GTA V'], 900001),
    (990403, 'sws-re', 'Zyx Evil 4', array['RE4'], 900002),
    (990404, 'sws-ff', 'Zyx Fantasy VII', array['FF VII'], 900003),
    (990405, 'sws-loose', 'Zyx Gods and Cosmos', '{}', 990000);

create function pg_temp.finds(p_term text, p_id bigint) returns boolean
language sql as $$
    select exists (
        select 1 from public.search_games(p_term, 20, false)
        where id = p_id and tier = 0
    );
$$;

select ok(pg_temp.finds(term, 990401), 'finds it by ' || term)
from unnest(array['csgo', 'cs:go', 'cs;go', 'cs go', 'CS: GO', 'cs-go', 'cs'])
    as t (term);
select ok(pg_temp.finds('gta v', 990402), 'finds it by gta v');
select ok(pg_temp.finds('re 4', 990403), 'finds it by re 4');
select ok(pg_temp.finds('ff 7', 990404), 'finds it by ff 7');

select is(
    (select count(*) from search_games('cs go', 50, false) where id = 990405),
    0::bigint, 'never looks for short words one at a time');
select is(
    (select search_alt from games where id = 990401), 'cs csgo',
    'keeps a two-letter name in Latin letters, and drops one in another script');
select is(
    (select count(*) from search_games('cs', 50, false) where id = 990402),
    0::bigint, 'two letters match a whole name, not part of one');
select ok(not has_function_privilege('authenticated',
    'public.search_games(text, int, boolean)', 'execute'),
    'is the API''s alone to call');

select * from finish();
rollback;
