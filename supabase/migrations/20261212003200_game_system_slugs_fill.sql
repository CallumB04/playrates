-- Fills the system copies for games that were here before the trigger. As
-- with the platform copies, the live catalogue is filled in batches first,
-- since one pass over it outlasts the timeout and holds every write to
-- games; there this only checks. Elsewhere it does the work.

set search_path = pg_catalog, public;

-- Without bumping updated_at, which the sitemap reports as each game's
-- last change, or the change log, which has nothing to say.
alter table public.games disable trigger games_set_updated_at;
alter table public.games disable trigger games_events;

update public.games g
set system_slugs = s.slugs
from (
    select game_id, array_agg(system_slug order by system_slug) as slugs
    from public.game_systems group by game_id
) s
where g.id = s.game_id
  and g.system_slugs is distinct from s.slugs;

alter table public.games enable trigger games_set_updated_at;
alter table public.games enable trigger games_events;

analyze public.games;
