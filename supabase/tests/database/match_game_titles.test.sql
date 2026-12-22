-- The spreadsheet import's matching: one best game a name, sure only of an
-- exact title, adult games left out unless asked, and the API's alone.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(6);

insert into games (id, slug, title, has_sexual_content, igdb_rating_count)
overriding system value
values
    (990301, 'mgt-quiet-harbour', 'Quiet Harbour Zyx', false, 50),
    (990302, 'mgt-quiet-harbour-2', 'Quiet Harbour Zyx 2', false, 10),
    (990303, 'mgt-velvet', 'Velvet Lantern Qwv', true, 5);

create temporary table m as
select * from match_game_titles(
    array['quiet harbour zyx', 'Quiet Harbor Zyx 2', 'Nothing Like It Xqjz', 'Velvet Lantern Qwv'],
    false
);

select is((select id from m where ord = 1), 990301::bigint,
    'matches a title whatever its case');
select is((select tier from m where ord = 1), 0::smallint,
    'is sure of an exact title');
select ok((select tier from m where ord = 2) > 0,
    'is less sure of a near one');
select is((select count(*) from m where ord = 3), 0::bigint,
    'finds nothing for a name it can''t place');
select is((select count(*) from m where ord = 4), 0::bigint,
    'leaves an adult game out unless asked');

select ok(not has_function_privilege('authenticated',
    'public.match_game_titles(text[], boolean)', 'execute'),
    'is the API''s alone to call');

select * from finish();
rollback;
