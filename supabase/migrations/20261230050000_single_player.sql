-- The library's shelves (Done in a weekend, Worlds to get lost in, Classics)
-- go by how long a game takes, which says nothing of one played online
-- against others. IGDB knows how each is played, so that's kept here. Null
-- where it hasn't said. Filled as games are next refreshed.

set search_path = pg_catalog, public;

alter table public.games add column single_player boolean;
