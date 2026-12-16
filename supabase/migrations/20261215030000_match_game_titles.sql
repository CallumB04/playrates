-- The spreadsheet import matches a member's own list of names to the
-- catalogue, a hundred at a time. Each name is searched as the search box
-- would search it, best match only, so a list matches the way typing it
-- would. Tier 0 is the title or one of its other names exactly: the import
-- ticks those, and asks about the rest.

set search_path = pg_catalog, public;

create or replace function public.match_game_titles(
    p_titles text[],
    p_include_sexual boolean
)
returns table (ord int, id bigint, tier smallint)
language sql
stable
set search_path = pg_catalog, public
as $$
    select t.ord::int, m.id, m.tier
    from unnest(p_titles) with ordinality as t (title, ord)
    cross join lateral public.search_games(t.title, 1, p_include_sexual) as m
    order by t.ord;
$$;

revoke execute on function public.match_game_titles(text[], boolean)
    from anon, authenticated, public;
