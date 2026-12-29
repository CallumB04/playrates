-- Search and the games list touched thousands of pages for an answer of a
-- few games, and on the live server's small processor that sometimes ran past
-- the time limit.
--
-- Totals: a hundred thousand games were counted again by every new server
-- while a visitor waited. They're kept in a table and counted once a day.
-- "Acclaimed" and "critics' scores" within a window of dates had no index.
-- Search read every match before choosing; now it starts from the best known
-- games and stops once it has enough.

set search_path = pg_catalog, public;

/* An index entry has a size limit, and a game over it couldn't be saved. The
   longest names today come to 493 characters. */
create or replace function public.games_set_search_title()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
    new.search_title := public.search_key(new.title);
    new.search_text := array_to_string(public.search_words(new.title), ' ');
    new.search_alt := left(coalesce((
        select string_agg(distinct k, ' ')
        from unnest(new.alt_names) as a (name)
        cross join lateral public.search_key(a.name) as k
        -- a short key is all that's left of a name in another script,
        -- unless the name was in this one
        where (length(k) >= 3 or (length(k) = 2 and a.name ~ '^[ -~]+$'))
          and k <> new.search_title
    ), ''), 1800);
    return new;
end;
$$;

/* Ranked: a game called just that; then the query from the start of a word of
   a title, or of another name; then anywhere, any order, and typos. Within
   each, the best known first. So each step that fills the list is the last
   one needed.

   tier is as it was: 0 the title or another name is the query, 1 from the
   start of a word, 2 looser, 3 a typo. */
create or replace function public.search_games(
    p_query text,
    p_limit int,
    p_include_sexual boolean
)
returns table (id bigint, tier smallint)
language plpgsql
stable
set search_path = pg_catalog, public, extensions
set plan_cache_mode = force_custom_plan
as $$
declare
    v_words text[] := public.search_words(p_query);
    v_key text := array_to_string(v_words, '');
    v_text text := array_to_string(v_words, ' ');
    v_longest int;
    -- Each word anywhere, the longest first.
    v_patterns text[];
    -- What a typo is measured against.
    v_near text;
    v_titles bigint[];
    v_ids bigint[];
    v_tiers smallint[];
    v_left int;
    -- How many of the best known games to look through first.
    v_known int;
begin
    -- Nothing but punctuation has no key: the title as typed.
    if v_key = '' then
        return query
        select g.id, 1::smallint
        from public.games g
        where g.title ilike '%' || replace(replace(replace(p_query,
                  '\', '\\'), '%', '\%'), '_', '\_') || '%'
          and (p_include_sexual or not g.has_sexual_content)
        order by g.igdb_rating_count desc nulls last, g.id
        limit p_limit;
        return;
    end if;

    select array_agg(e.id) into v_titles
    from (
        select g.id from public.games g
        where g.search_title = v_key
          and (p_include_sexual or not g.has_sexual_content)
        order by g.igdb_rating_count desc nulls last, g.id
        limit p_limit
    ) e;
    v_titles := coalesce(v_titles, '{}');
    return query select t.id, 0::smallint from unnest(v_titles) as t (id);
    v_left := p_limit - cardinality(v_titles);
    if v_left <= 0 then
        return;
    end if;

    select max(length(w)), array_agg('%' || w || '%' order by length(w) desc)
    into v_longest, v_patterns
    from unnest(v_words) as w;
    v_known := case
        when length(v_key) < 3 or v_longest = 3 then 2147483647
        when length(v_text) <= 12 and p_limit <= 20 then 2000
        else 0 end;

    /* The best known games first, from an index small enough to read whole.
       Every one of them is better known than any game outside it, so if they
       fill the list it is the right list. That saves the short searches, which
       match thousands. Longer words are rarer and their own index soon finds
       them, so for those only the top is tried, and only for a short list.

       One or two characters are the start of a title, or the whole of one of
       its other names: "cs". */
    if v_known > 0 then
        select array_agg(w.id), array_agg(w.tier) into v_ids, v_tiers
        from (
            select k.id,
                   (case when length(v_key) > 1
                          and ' ' || k.search_alt || ' ' like '% ' || v_key || ' %'
                         then 0 else 1 end)::smallint as tier
            from (
                select g.id, g.igdb_rating_count, g.search_text, g.search_alt
                from public.games g
                where g.igdb_rating_count >= 10
                  and (p_include_sexual or not g.has_sexual_content)
                order by g.igdb_rating_count desc, g.id
                limit v_known
            ) k
            where case when length(v_key) < 3 then
                      replace(k.search_text, ' ', '') like v_key || '%'
                      or (length(v_key) = 2
                          and ' ' || k.search_alt || ' ' like '% ' || v_key || ' %')
                  else
                      ' ' || k.search_text like '% ' || v_text || '%'
                      or ' ' || k.search_alt like '% ' || v_key || '%'
                  end
              and k.id <> all (v_titles)
            order by k.igdb_rating_count desc, k.id
            limit v_left
        ) w;
    end if;

    /* All of them, then sorted: asked for in order, Postgres can choose to
       read the whole catalogue from the best known down. */
    if coalesce(cardinality(v_ids), 0) < v_left and length(v_key) < 3 then
        with matches as materialized (
            select g.id, 1 as tier, g.igdb_rating_count as popularity
            from public.games g
            where g.search_title like v_key || '%'
              and (p_include_sexual or not g.has_sexual_content)
            union all
            -- Spelled out so each is found through the trigram index.
            select g.id, 0, g.igdb_rating_count
            from public.games g
            where length(v_key) = 2
              and (g.search_alt = v_key
                   or g.search_alt like v_key || ' %'
                   or g.search_alt like '% ' || v_key
                   or g.search_alt like '% ' || v_key || ' %')
              and (p_include_sexual or not g.has_sexual_content)
        )
        select array_agg(a.id), array_agg(a.tier) into v_ids, v_tiers
        from (
            select m.id, min(m.tier)::smallint as tier
            from matches m
            where m.id <> all (v_titles)
            group by m.id
            order by max(m.popularity) desc nulls last, m.id
            limit v_left
        ) a;
    elsif coalesce(cardinality(v_ids), 0) < v_left then
        with matches as materialized (
            select g.id, g.search_alt, g.igdb_rating_count as popularity
            from public.games g
            where ((v_longest > 3
                    and (g.search_text like '%' || v_text || '%'
                         or g.search_alt like '%' || v_key || '%')
                    and (' ' || g.search_text like '% ' || v_text || '%'
                         or ' ' || g.search_alt like '% ' || v_key || '%'))
                   -- Two reads of each index, but not of every word with
                   -- those three letters inside it.
                   or (v_longest <= 3
                       and (g.search_text like v_text || '%'
                            or g.search_text like '% ' || v_text || '%'
                            or g.search_alt like v_key || '%'
                            or g.search_alt like '% ' || v_key || '%')))
              and (p_include_sexual or not g.has_sexual_content)
        )
        select array_agg(a.id), array_agg(a.tier) into v_ids, v_tiers
        from (
            select m.id,
                   (case when ' ' || m.search_alt || ' ' like '% ' || v_key || ' %'
                         then 0 else 1 end)::smallint as tier
            from matches m
            where m.id <> all (v_titles)
            order by m.popularity desc nulls last, m.id
            limit v_left
        ) a;
    end if;

    v_ids := coalesce(v_ids, '{}');
    return query
    select a.id, a.tier from unnest(v_ids, v_tiers) as a (id, tier);
    v_left := v_left - cardinality(v_ids);
    if v_left <= 0 or length(v_key) < 3 then
        return;
    end if;
    v_ids := v_titles || v_ids;

    /* Words of one and two letters make no trigrams worth the name, and
       looking for each read every game: "cs:go" is only ever "csgo". */
    v_near := case when v_longest < 3 then v_key else v_text end;
    /* A letter missing from one long word costs it more than the usual 0.6
       allows: "mincraft" is 0.58 of the way to Minecraft. Lower still, and for
       several words, is thousands more games to read. */
    perform set_config('pg_trgm.word_similarity_threshold',
        case when cardinality(v_words) = 1 and v_longest > 5
             then '0.55' else '0.6' end, true);

    return query
    with loose as (
        select g.id, 2 as kind, g.igdb_rating_count as popularity
        from public.games g
        where length(v_key) > 3
          and (g.search_title like '%' || v_key || '%'
               or g.search_alt like '%' || v_key || '%')
          and (p_include_sexual or not g.has_sexual_content)
        union all
        select g.id, 2, g.igdb_rating_count
        from public.games g
        where cardinality(v_words) > 1
          and v_longest > 3
          and g.search_title like all (v_patterns)
          -- the longest word finds candidates through the index
          and g.search_title like v_patterns[1]
          and (p_include_sexual or not g.has_sexual_content)
        union all
        /* Three letters are in the middle of thousands of words, so only the
           well known games are looked through for those. */
        select k.id, 2, k.igdb_rating_count
        from public.games k
        where k.igdb_rating_count >= 10
          and v_longest = 3
          and (k.search_alt like '%' || v_key || '%'
               or k.search_text like all (v_patterns))
          and (p_include_sexual or not k.has_sexual_content)
    ),
    /* Typos, when the matches that start where a word does are thin. They
       rank with the loose matches, by popularity: "witchr" is far likelier
       The Witcher than Witch Rise. Of many equally near, the ones people
       have heard of. */
    close as (
        select g.id, 3 as kind, g.igdb_rating_count as popularity
        from public.games g
        where cardinality(v_ids) < 8
          and g.search_text %> v_near
          and (p_include_sexual or not g.has_sexual_content)
        order by word_similarity(v_near, g.search_text)
                 + 0.03 * ln(1 + coalesce(g.igdb_rating_count, 0)) desc, g.id
        limit p_limit
    ),
    hits as (
        select * from loose
        union all
        select * from close
    )
    select h.id, min(h.kind)::smallint
    from hits h
    where h.id <> all (v_ids)
    group by h.id
    order by max(h.popularity) desc nulls last, h.id
    limit v_left;
end;
$$;

revoke execute on function public.search_games(text, int, boolean)
    from anon, authenticated, public;

/* A title matched to a game wants the one called just that, even where a
   better known one starts the same way. */
create or replace function public.match_game_titles(
    p_titles text[],
    p_include_sexual boolean
)
returns table (ord int, id bigint, tier smallint)
language sql
stable
set search_path = pg_catalog, public
as $$
    select t.ord::int, m.id, m.tier
    from unnest(p_titles) with ordinality as t (title, ord)
    cross join lateral (
        select s.id, s.tier
        from public.search_games(t.title, 8, p_include_sexual)
            with ordinality as s (id, tier, place)
        order by s.tier <> 0, s.place
        limit 1
    ) as m
    order by t.ord;
$$;

revoke execute on function public.match_game_titles(text[], boolean)
    from anon, authenticated, public;

/* What a search shows when the whole of it runs out of time: the steps of
   search_games that read next to nothing. */
create or replace function public.search_games_quick(
    p_query text,
    p_limit int,
    p_include_sexual boolean
)
returns table (id bigint, tier smallint)
language plpgsql
stable
set search_path = pg_catalog, public, extensions
set plan_cache_mode = force_custom_plan
as $$
declare
    v_key text := public.search_key(p_query);
    v_text text := array_to_string(public.search_words(p_query), ' ');
begin
    if v_key = '' then
        return;
    end if;
    return query
    with named as (
        select g.id, 0 as kind, g.igdb_rating_count as popularity
        from public.games g
        where g.search_title = v_key
          and (p_include_sexual or not g.has_sexual_content)
        limit p_limit
    ),
    known as (
        select k.id,
               case when ' ' || k.search_alt || ' ' like '% ' || v_key || ' %'
                    then 0 else 1 end as kind,
               k.igdb_rating_count as popularity
        from public.games k
        where k.igdb_rating_count >= 10
          and (' ' || k.search_text like '% ' || v_text || '%'
               or ' ' || k.search_alt like '% ' || v_key || '%')
          and (p_include_sexual or not k.has_sexual_content)
        order by k.igdb_rating_count desc, k.id
        limit p_limit
    )
    select h.id, min(h.kind)::smallint
    from (select n.*, 0 as place from named n
          union all
          select k.*, 1 from known k) h
    group by h.id
    order by min(h.place), max(h.popularity) desc nulls last, h.id
    limit p_limit;
end;
$$;

revoke execute on function public.search_games_quick(text, int, boolean)
    from anon, authenticated, public;

/* How many games each plain list holds: all of them, or those of a genre, a
   platform or a console, released, still to come or both. */
create table if not exists public.catalogue_totals (
    key text primary key,
    total bigint not null,
    counted_at timestamptz not null default now()
);
alter table public.catalogue_totals enable row level security;
revoke all on public.catalogue_totals from anon, authenticated;

create or replace function public.catalogue_total_key(
    p_platform text,
    p_systems text[],
    p_genres text[],
    p_window text,
    p_include_sexual boolean
)
returns text
language sql
immutable
set search_path = pg_catalog, public
as $$
    select concat_ws('|',
        coalesce(p_window, 'any'),
        case when p_include_sexual then 'everything' else 'family' end,
        'genres=' || coalesce((select string_agg(distinct g, ',' order by g)
                               from unnest(p_genres) as g), ''),
        -- A console is within its family, so with consoles the family is moot.
        'systems=' || coalesce((select string_agg(distinct s, ',' order by s)
                                from unnest(p_systems) as s), ''),
        'platform=' || case when cardinality(p_systems) > 0 then ''
                            else coalesce(p_platform, '') end);
$$;

revoke execute on function public.catalogue_total_key(
    text, text[], text[], text, boolean) from anon, authenticated, public;

/* The kept total, if there is one, and whether it's due another count. Reads
   one row. */
create or replace function public.catalogue_total(
    p_platform text,
    p_systems text[],
    p_genres text[],
    p_window text,
    p_include_sexual boolean
)
returns table (total bigint, stale boolean)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select t.total, t.counted_at < now() - interval '30 hours'
    from public.catalogue_totals t
    where t.key = public.catalogue_total_key(
        p_platform, p_systems, p_genres, p_window, p_include_sexual);
$$;

revoke execute on function public.catalogue_total(
    text, text[], text[], text, boolean) from anon, authenticated, public;

/* Counts one list and keeps the answer. Null if another server is already
   counting it. */
create or replace function public.recount_catalogue_total(
    p_platform text,
    p_systems text[],
    p_genres text[],
    p_window text,
    p_include_sexual boolean
)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_key text := public.catalogue_total_key(
        p_platform, p_systems, p_genres, p_window, p_include_sexual);
    v_total bigint;
begin
    if not pg_try_advisory_xact_lock(hashtextextended(v_key, 0)) then
        return null;
    end if;
    v_total := public.count_games_in_any(
        p_platform, p_systems, p_genres, p_include_sexual,
        case when p_window = 'released' then current_date end,
        case when p_window = 'upcoming' then current_date end);
    /* Any made-up slug can be asked for, and filters can be put together
       without end: only real, simple ones are worth a row. */
    if v_total > 0 and coalesce(cardinality(p_genres), 0)
                       + coalesce(cardinality(p_systems), 0) <= 2 then
        insert into public.catalogue_totals as t (key, total, counted_at)
        values (v_key, v_total, now())
        on conflict (key) do update
        set total = excluded.total, counted_at = excluded.counted_at;
    end if;
    return v_total;
end;
$$;

revoke execute on function public.recount_catalogue_total(
    text, text[], text[], text, boolean) from anon, authenticated, public;

/* Every simple total in one pass over the catalogue for each kind, once a
   day. By kind, so each is well inside the time limit. */
create or replace function public.refresh_catalogue_totals(p_kind text)
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_links text := case p_kind
        when 'all' then '(select null::text as slug, null::bigint as game_id)'
        when 'genre' then '(select genre_slug as slug, game_id from public.game_genres)'
        when 'platform' then '(select platform_slug as slug, game_id from public.game_platforms)'
        when 'system' then '(select system_slug as slug, game_id from public.game_systems)'
    end;
    v_kept int;
begin
    if v_links is null then
        raise exception 'unknown kind %', p_kind;
    end if;
    execute format(
        $sql$
        insert into public.catalogue_totals as t (key, total, counted_at)
        select public.catalogue_total_key(
                   case when $1 = 'platform' then c.slug end,
                   case when $1 = 'system' then array[c.slug] else '{}' end,
                   case when $1 = 'genre' then array[c.slug] else '{}' end,
                   w.name, a.adult),
               sum(c.n) filter (
                   where (a.adult or not c.has_sexual_content)
                     and (w.name = 'any' or w.name = c.timing)),
               now()
        from (
            select l.slug, g.has_sexual_content,
                   case when g.release_date <= current_date then 'released'
                        when g.release_date > current_date then 'upcoming'
                   end as timing,
                   count(*) as n
            from public.games g
            join %s l on %s
            group by 1, 2, 3
        ) c
        cross join (values ('any'), ('released'), ('upcoming')) as w (name)
        cross join (values (false), (true)) as a (adult)
        group by c.slug, w.name, a.adult
        having sum(c.n) filter (
                   where (a.adult or not c.has_sexual_content)
                     and (w.name = 'any' or w.name = c.timing)) > 0
        on conflict (key) do update
        set total = excluded.total, counted_at = excluded.counted_at
        $sql$,
        v_links, case when p_kind = 'all' then 'true' else 'l.game_id = g.id' end)
    using p_kind;
    get diagnostics v_kept = row_count;

    -- Filters nobody has put together lately.
    if p_kind = 'all' then
        delete from public.catalogue_totals
        where counted_at < now() - interval '14 days';
    end if;
    return v_kept;
end;
$$;

revoke execute on function public.refresh_catalogue_totals(text)
    from anon, authenticated, public;

-- There from the first visit.
select public.refresh_catalogue_totals(kind)
from unnest(array['all', 'genre', 'platform', 'system']) as k (kind);

-- Last, as each holds off writes to the games table until this commits.
create index if not exists games_well_known_idx
    on public.games (igdb_rating_count desc, id)
    include (search_text, search_alt, has_sexual_content)
    where igdb_rating_count >= 10;

-- The columns a filter reads, so a page is found in the index alone. Only the
-- seventh of the catalogue with a critics' score.
create index if not exists games_acclaim_scored_idx
    on public.games (acclaim desc nulls last, critic_score desc nulls last, id)
    include (release_date, has_sexual_content, genre_slugs, platform_slugs)
    where acclaim is not null;
create index if not exists games_critic_scored_idx
    on public.games (critic_score desc nulls last, id)
    include (release_date, has_sexual_content, genre_slugs, platform_slugs)
    where critic_score is not null;
