-- How long a game takes to beat, from IGDB's own submissions: rushed, with
-- some extras, and to 100%, in seconds, with how many people sent them.
-- HowLongToBeat has no API and its terms forbid scraping, so IGDB it is.
--
-- time_to_beat_sort is the figure the library sorts by: the "with extras"
-- time, kept only once three people agree on one, so a single submission
-- can't put a game at the top of "shortest". Its indexes are partial: only
-- a few thousand games have one, and the catalogue is most of the
-- database.

set search_path = pg_catalog, public;

alter table public.games
    add column if not exists time_to_beat_hastily integer,
    add column if not exists time_to_beat_normally integer,
    add column if not exists time_to_beat_completely integer,
    add column if not exists time_to_beat_count integer,
    add column if not exists time_to_beat_sort integer;

create index if not exists games_time_to_beat_shortest_idx on public.games
    (time_to_beat_sort asc, id)
    include (has_sexual_content, genre_slugs, platform_slugs)
    where time_to_beat_sort is not null;

create index if not exists games_time_to_beat_longest_idx on public.games
    (time_to_beat_sort desc, id)
    include (has_sexual_content, genre_slugs, platform_slugs)
    where time_to_beat_sort is not null;

/* Writes IGDB's times for many games at once, matched on their IGDB id.
   Takes [{ "igdb_id", "hastily", "normally", "completely", "count" }] and
   returns how many games changed. Quietly: a time is no reason to tell the
   sitemap the page changed.

   IGDB averages whatever players send, so some of it is noise, kept out:
   - a zero is no answer;
   - past 200 hours rushed or with extras, or 500 to 100%, it is an endless
     game (Roblox, League of Legends) or a joke, not a time to beat;
   - a game not out yet has no times, whatever was sent for it. */
create or replace function public.set_games_time_to_beat(p_rows jsonb)
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_changed int;
begin
    perform set_config('playrates.quiet_update', 'on', true);
    update public.games g
    set time_to_beat_hastily = c.hastily,
        time_to_beat_normally = c.normally,
        time_to_beat_completely = c.completely,
        time_to_beat_count = c.count,
        time_to_beat_sort = case when c.count >= 3 then c.normally end
    from (
        select
            game.id,
            case when o.out and r.hastily between 1 and 200 * 3600
                then r.hastily end as hastily,
            case when o.out and r.normally between 1 and 200 * 3600
                then r.normally end as normally,
            case when o.out and r.completely between 1 and 500 * 3600
                then r.completely end as completely,
            case when o.out then r.count end as count
        from jsonb_to_recordset(p_rows) as r (
            igdb_id bigint,
            hastily int,
            normally int,
            completely int,
            count int
        )
        join public.games game on game.igdb_id = r.igdb_id
        cross join lateral (
            select game.release_date is not null
               and game.release_date <= current_date as out
        ) o
    ) c
    where g.id = c.id
      and (g.time_to_beat_hastily, g.time_to_beat_normally,
           g.time_to_beat_completely, g.time_to_beat_count)
          is distinct from (c.hastily, c.normally, c.completely, c.count);
    get diagnostics v_changed = row_count;
    perform set_config('playrates.quiet_update', 'off', true);
    return v_changed;
end;
$$;

revoke execute on function public.set_games_time_to_beat(jsonb)
    from anon, authenticated, public;
