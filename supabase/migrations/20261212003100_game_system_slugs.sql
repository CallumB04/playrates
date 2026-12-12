-- The library filters by console as well as by family: SNES, N64 and
-- GameCube all read as "Nintendo" otherwise, and there is no PS5. Each game
-- carries a copy of its system slugs, indexed, beside its platform slugs,
-- kept in step with game_systems by the same trigger. The games already
-- here are filled by the next migration.

set search_path = pg_catalog, public;

alter table public.games
    add column if not exists system_slugs text[] not null default '{}';

create index if not exists games_system_slugs_idx
    on public.games using gin (system_slugs);

create or replace function public.games_sync_link_slugs()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    ids bigint[];
begin
    if tg_op = 'INSERT' then
        select array_agg(distinct game_id) into ids from changed_new;
    elsif tg_op = 'DELETE' then
        select array_agg(distinct game_id) into ids from changed_old;
    else
        select array_agg(distinct game_id) into ids
        from (select game_id from changed_old
              union select game_id from changed_new) c;
    end if;
    if ids is null then
        return null;
    end if;

    -- Only where the set really changed: a refresh rewrites the same links.
    if tg_table_name = 'game_genres' then
        update public.games g
        set genre_slugs = s.slugs
        from (
            select i.id, coalesce(
                (select array_agg(l.genre_slug order by l.genre_slug)
                 from public.game_genres l where l.game_id = i.id),
                '{}') as slugs
            from unnest(ids) as i (id)
        ) s
        where g.id = s.id and g.genre_slugs is distinct from s.slugs;
    elsif tg_table_name = 'game_systems' then
        update public.games g
        set system_slugs = s.slugs
        from (
            select i.id, coalesce(
                (select array_agg(l.system_slug order by l.system_slug)
                 from public.game_systems l where l.game_id = i.id),
                '{}') as slugs
            from unnest(ids) as i (id)
        ) s
        where g.id = s.id and g.system_slugs is distinct from s.slugs;
    else
        update public.games g
        set platform_slugs = s.slugs
        from (
            select i.id, coalesce(
                (select array_agg(l.platform_slug order by l.platform_slug)
                 from public.game_platforms l where l.game_id = i.id),
                '{}') as slugs
            from unnest(ids) as i (id)
        ) s
        where g.id = s.id and g.platform_slugs is distinct from s.slugs;
    end if;
    return null;
end;
$$;

revoke execute on function public.games_sync_link_slugs()
    from anon, authenticated, public;

create trigger game_systems_sync_insert after insert on public.game_systems
    referencing new table as changed_new
    for each statement execute function public.games_sync_link_slugs();
create trigger game_systems_sync_delete after delete on public.game_systems
    referencing old table as changed_old
    for each statement execute function public.games_sync_link_slugs();
create trigger game_systems_sync_update after update on public.game_systems
    referencing old table as changed_old new table as changed_new
    for each statement execute function public.games_sync_link_slugs();

-- The library's total for a console, as count_linked_games gives one for a
-- family: through the link tables, which reads indexes alone. A function of
-- its own, so the deployed callers of the other keep their signature.
create or replace function public.count_system_games(
    p_system text,
    p_genre text,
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
        case when p_genre is null then ''
             else format('and exists (select 1 from public.game_genres x '
                         'where x.game_id = g.id and x.genre_slug = %L)', p_genre) end,
        case when p_system is null then ''
             else format('and exists (select 1 from public.game_systems s '
                         'where s.game_id = g.id and s.system_slug = %L)', p_system) end,
        case when p_released_until is null then ''
             else format('and g.release_date <= %L', p_released_until) end,
        case when p_released_after is null then ''
             else format('and g.release_date > %L', p_released_after) end
    ) into n;
    return n;
end;
$$;

revoke execute on function public.count_system_games(text, text, boolean, date, date)
    from anon, authenticated, public;
