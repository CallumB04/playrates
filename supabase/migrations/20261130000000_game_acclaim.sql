-- How acclaimed a game is, for a year's best: its critic score, pulled
-- towards an ordinary one until enough players have rated it. Ranked by the
-- score alone, a 100 from a handful of reviews put games few know ahead of
-- the year's best known ones.
--
-- A column the trigger keeps, not a generated one: adding a stored
-- generated column rewrites every row of the catalogue, which is most of
-- the database.

set search_path = pg_catalog, public;

alter table public.games add column if not exists acclaim real;

/* 70 at the weight of 50 player ratings: a game few have rated sits near
   70 whatever the critics gave it, and one thousands have rated keeps its
   own score. */
create or replace function public.game_acclaim(
    p_critic_score integer,
    p_rating_count integer
)
returns real
language sql
immutable
set search_path = pg_catalog, public
as $$
    select case
        when p_critic_score is null then null
        else ((p_critic_score * coalesce(p_rating_count, 0) + 70 * 50)::real
              / (coalesce(p_rating_count, 0) + 50))
    end;
$$;
revoke execute on function public.game_acclaim(integer, integer)
    from anon, authenticated, public;

create or replace function public.games_set_acclaim()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    new.acclaim := public.game_acclaim(new.critic_score, new.igdb_rating_count);
    return new;
end;
$$;
revoke execute on function public.games_set_acclaim()
    from anon, authenticated, public;

drop trigger if exists games_set_acclaim on public.games;
create trigger games_set_acclaim
    before insert or update of critic_score, igdb_rating_count on public.games
    for each row execute function public.games_set_acclaim();

-- Only games with a critic score have one. Without bumping updated_at,
-- which the sitemap reports as each game's last change, or the change log.
alter table public.games disable trigger games_set_updated_at;
alter table public.games disable trigger games_events;

update public.games
set acclaim = public.game_acclaim(critic_score, igdb_rating_count)
where critic_score is not null
  and acclaim is distinct from public.game_acclaim(critic_score, igdb_rating_count);

alter table public.games enable trigger games_set_updated_at;
alter table public.games enable trigger games_events;

analyze public.games;
