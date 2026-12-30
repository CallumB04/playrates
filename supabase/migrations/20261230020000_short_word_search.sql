-- Searches made only of short words ("cs:go", "re 4") read every game and
-- timed out: a word under three letters has no trigrams for the index to
-- find. They are searched as the words run together, "csgo", which is how
-- the titles and names are kept.
--
-- Two letters also find a game by its other names now, "cs" for one, so a
-- name of two letters is kept when it was written in plain Latin letters.

set search_path = pg_catalog, public;

create or replace function public.games_set_search_title()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
    new.search_title := public.search_key(new.title);
    new.search_text := array_to_string(public.search_words(new.title), ' ');
    new.search_alt := coalesce((
        select string_agg(distinct k, ' ')
        from unnest(new.alt_names) as a (name)
        cross join lateral public.search_key(a.name) as k
        -- a short key is all that's left of a name in another script,
        -- unless the name was in this one
        where (length(k) >= 3 or (length(k) = 2 and a.name ~ '^[ -~]+$'))
          and k <> new.search_title
    ), '');
    return new;
end;
$$;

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
    v_longest text;
    v_text text := array_to_string(v_words, ' ');
    -- What a typo is measured against.
    v_near text;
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

    /* One or two characters make no trigrams: from the start, as before.
       Planned with the prefix itself, by EXECUTE, so the column's own
       statistics say how common it is: "a" starts thousands of titles and
       is best found walking the most popular, "zz" a handful, best found
       through the prefix index. A plan made blind to the prefix suits
       neither. */
    if length(v_key) < 3 then
        return query execute
            'select h.id, min(h.tier)::smallint
             from (
                 (select g.id, 0 as tier, g.igdb_rating_count as popularity
                  from public.games g
                  where g.search_title = $1
                    and ($3 or not g.has_sexual_content)
                  limit $4)
                 union all
                 -- One of its other names: "cs". Spelled out so each is
                 -- found through the trigram index.
                 (select g.id, 0, g.igdb_rating_count
                  from public.games g
                  where length($1) = 2
                    and (g.search_alt = $1
                         or g.search_alt like $1 || '' %''
                         or g.search_alt like ''% '' || $1
                         or g.search_alt like ''% '' || $1 || '' %'')
                    and ($3 or not g.has_sexual_content))
                 union all
                 -- by popularity alone, so the index order can serve it
                 (select g.id, 1, g.igdb_rating_count
                  from public.games g
                  where g.search_title like $2
                    and ($3 or not g.has_sexual_content)
                  order by g.igdb_rating_count desc nulls last, g.id
                  limit $4)
             ) h
             group by h.id
             order by min(h.tier), max(h.popularity) desc nulls last, h.id
             limit $4'
            using v_key, v_key || '%', p_include_sexual, p_limit;
        return;
    end if;

    select w into v_longest from unnest(v_words) as w
    order by length(w) desc limit 1;
    /* Words of one and two letters make no trigrams worth the name, and
       looking for each read every game: "cs:go" is only ever "csgo". */
    v_near := case when length(v_longest) < 3 then v_key else v_text end;

    return query
    with exact as materialized (
        select g.id, g.igdb_rating_count as popularity
        from public.games g
        where (g.search_title = v_key
               -- the contains finds candidates through the index; the
               -- spaces then hold it to one whole name
               or (g.search_alt like '%' || v_key || '%'
                   and ' ' || g.search_alt || ' ' like '% ' || v_key || ' %'))
          and (p_include_sexual or not g.has_sexual_content)
    ),
    within as materialized (
        select g.id, g.igdb_rating_count as popularity,
               -- From the start of a word: "witcher 3" in "The Witcher 3",
               -- not "witchr" across "Witch Rise".
               (' ' || g.search_text like '% ' || v_text || '%'
                or ' ' || g.search_alt like '% ' || v_key || '%') as aligned
        from public.games g
        where (g.search_title like '%' || v_key || '%'
               or g.search_alt like '%' || v_key || '%')
          and (p_include_sexual or not g.has_sexual_content)
    ),
    every_word as materialized (
        select g.id, g.igdb_rating_count as popularity
        from public.games g
        where cardinality(v_words) > 1
          and length(v_longest) >= 3
          -- the longest word finds candidates through the index
          and g.search_title like '%' || v_longest || '%'
          and g.search_title like all (
              select '%' || w || '%' from unnest(v_words) as w)
          and (p_include_sexual or not g.has_sexual_content)
    ),
    strict as (
        (select e.id, 0::smallint as kind, e.popularity
         from exact e
         order by e.popularity desc nulls last limit p_limit)
        union all
        (select c.id, 1::smallint, c.popularity
         from within c where c.aligned
         order by c.popularity desc nulls last limit p_limit)
        union all
        (select c.id, 2::smallint, c.popularity
         from within c where not c.aligned
         order by c.popularity desc nulls last limit p_limit)
        union all
        (select a.id, 2::smallint, a.popularity
         from every_word a
         order by a.popularity desc nulls last limit p_limit)
    ),
    /* Typos, when the matches that start where a word does are thin. They
       rank with the loose matches, by popularity: "witchr" is far likelier
       The Witcher than Witch Rise. */
    close as (
        select g.id, 3::smallint as kind, g.igdb_rating_count as popularity
        from public.games g
        where (select count(distinct s.id) from strict s where s.kind < 2) < 8
          and g.search_text %> v_near
          and (p_include_sexual or not g.has_sexual_content)
        order by word_similarity(v_near, g.search_text) desc,
                 g.igdb_rating_count desc nulls last
        limit p_limit
    ),
    hits as (
        select * from strict
        union all
        select * from close
    )
    select h.id, min(h.kind)::smallint
    from hits h
    group by h.id
    order by least(min(h.kind), 2), max(h.popularity) desc nulls last, h.id
    limit p_limit;
end;
$$;

revoke execute on function public.search_games(text, int, boolean)
    from anon, authenticated, public;

-- The few games with a two-letter name get it, without looking changed.
do $$
begin
    perform set_config('playrates.quiet_update', 'on', true);
    update public.games g
    set alt_names = g.alt_names
    where exists (
        select 1 from unnest(g.alt_names) as a (name)
        where length(a.name) between 2 and 6
          and a.name ~ '^[ -~]+$'
          and length(public.search_key(a.name)) = 2
    );
end;
$$;
