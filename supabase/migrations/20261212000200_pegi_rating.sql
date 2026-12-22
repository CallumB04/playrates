-- Members can be 13. The welcome's first grid leaves out games rated for
-- adults, and the game page names the age rating, so PEGI is kept beside
-- the ESRB rating. Filled from IGDB as games are next refreshed.

set search_path = pg_catalog, public;

alter table public.games add column pegi_rating text;
