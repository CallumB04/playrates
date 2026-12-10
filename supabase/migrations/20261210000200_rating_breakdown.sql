-- An advanced rating: a log scored by category (gameplay, story, art,
-- soundtrack, characters), each a whole 1 to 10, any left out. The log's
-- rating is their mean to the nearest half point, which the API works out,
-- so everything that reads a rating reads it as before.

set search_path = pg_catalog, public;

alter table public.game_logs
    add column if not exists rating_breakdown jsonb;

/* An object of the known categories, each an integer from 1 to 10, with at
   least one: an empty breakdown is stored as none. */
create or replace function public.valid_rating_breakdown(p jsonb)
returns boolean
language sql
immutable
security definer
set search_path = pg_catalog, public
as $$
    select p is null or (
        jsonb_typeof(p) = 'object'
        and exists (select 1 from jsonb_object_keys(p))
        and not exists (
            select 1
            from jsonb_each(p) as e (key, value)
            where e.key not in ('gameplay', 'story', 'art', 'soundtrack', 'characters')
               or jsonb_typeof(e.value) <> 'number'
               or (e.value #>> '{}')::numeric not in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
        )
    );
$$;

revoke execute on function public.valid_rating_breakdown(jsonb)
    from anon, authenticated, public;

alter table public.game_logs
    drop constraint if exists game_logs_rating_breakdown;
alter table public.game_logs
    add constraint game_logs_rating_breakdown
    check (public.valid_rating_breakdown(rating_breakdown));
