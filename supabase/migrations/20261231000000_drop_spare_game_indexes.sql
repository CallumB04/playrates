-- Two indexes on games that nothing needs any more, 21 MB between them, and
-- every save of a game wrote an entry in each.
--
-- games_critic_covering_idx: the critics' score sort reads only games with a
-- score since 20261230030000, through games_critic_scored_idx.
-- games_recheck_idx: made for a search of the whole catalogue. The job now
-- asks only for games out lately or to come, which
-- games_released_covering_idx finds as fast.

set search_path = pg_catalog, public;

-- Fail rather than hold up every read of games behind a long query.
set lock_timeout = '3s';

drop index if exists public.games_critic_covering_idx;
drop index if exists public.games_recheck_idx;

reset lock_timeout;
