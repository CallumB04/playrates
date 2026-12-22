-- The library's total when a filter has several values, a DS and a 3DS or
-- two genres: a game counts if it has any of them. Beside the one-value
-- counts, which the deployed callers keep. Built as text like them, every
-- value quoted, so each choice plans for its own values.

set search_path = pg_catalog, public;

create or replace function public.count_games_in_any(
    p_platform text,
    p_systems text[],
    p_genres text[],
    p_include_sexual boolean,
    p_released_until date default null,
    p_released_after date default null
)
returns bigint
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
    n bigint;
begin
    execute format(
        'select count(*) from public.games g where true %s %s %s %s %s',
        case when p_include_sexual then ''
             else 'and not g.has_sexual_content' end,
        case when p_genres is null or cardinality(p_genres) = 0 then ''
             else format('and exists (select 1 from public.game_genres x '
                         'where x.game_id = g.id and x.genre_slug = any (%L::text[]))',
                         p_genres) end,
        -- A console is within its family, so with consoles the family is moot.
        case when p_systems is not null and cardinality(p_systems) > 0 then
                 format('and exists (select 1 from public.game_systems s '
                        'where s.game_id = g.id and s.system_slug = any (%L::text[]))',
                        p_systems)
             when p_platform is null then ''
             else format('and exists (select 1 from public.game_platforms p '
                         'where p.game_id = g.id and p.platform_slug = %L)', p_platform) end,
        case when p_released_until is null then ''
             else format('and g.release_date <= %L', p_released_until) end,
        case when p_released_after is null then ''
             else format('and g.release_date > %L', p_released_after) end
    ) into n;
    return n;
end;
$$;

revoke execute on function public.count_games_in_any(text, text[], text[], boolean, date, date)
    from anon, authenticated, public;
