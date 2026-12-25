-- The morning job's list of upcoming games to read again walked the stalest
-- rows of the whole catalogue to find 200 coming out soon: over the eight
-- seconds a statement gets, on a cold cache. This holds all it asks for.
set search_path = pg_catalog, public;

create index if not exists games_recheck_idx
    on public.games (release_date)
    include (synced_at, igdb_id)
    where igdb_id is not null;
