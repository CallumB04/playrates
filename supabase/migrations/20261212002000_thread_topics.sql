-- Threads about a topic rather than a game. In the December 2026 persona
-- test, a parent's question, retro collecting, ranked looking-for-group and
-- cosy tier lists all had to pretend to be about one game. A topic is a
-- short fixed list the API knows, so it is a checked column, not a table.
--
-- A new subject kind, as the community migration planned for: one nullable
-- column, a widened CHECK. The old create_community_thread stays for the
-- deployed code that still calls it.

set search_path = pg_catalog, public;

alter table public.community_threads
    add column topic text;

alter table public.community_threads
    drop constraint community_threads_subject_kind;
alter table public.community_threads
    add constraint community_threads_subject_kind
        check (subject_kind in ('game', 'patch_notes', 'topic'));

alter table public.community_threads
    add constraint community_threads_topic_subject
        check ((subject_kind = 'topic') = (topic is not null));

alter table public.community_threads
    add constraint community_threads_topic_known
        check (topic is null or topic in ('general', 'retro', 'lfg', 'parents'));

create index community_threads_topic_idx
    on public.community_threads (topic, last_activity_at desc)
    where topic is not null;

-- The topic joins the end of the card, so the view is replaced in place.
create or replace view public.community_thread_cards
with (security_invoker = true) as
select
    t.id,
    t.subject_kind,
    t.game_id,
    t.title,
    t.author_id,
    t.created_at,
    t.last_activity_at,
    g.title           as game_title,
    g.slug            as game_slug,
    coalesce(g.box_art_url, g.cover_url) as game_cover_url,
    coalesce(g.has_sexual_content, false) as game_has_sexual_content,
    p.username        as author_username,
    p.first_name      as author_first_name,
    p.avatar_url      as author_avatar_url,
    p.accent          as author_accent,
    s.message_count::int,
    s.contributor_count::int,
    s.recent_message_count::int,
    coalesce(c.contributors, '[]'::jsonb) as contributors,
    g.banner_url      as game_banner_url,
    t.topic
from public.community_threads t
left join public.games g
    on g.id = t.game_id
left join public.profiles p
    on p.id = t.author_id
cross join lateral (
    select
        count(*) as message_count,
        count(distinct m.author_id) as contributor_count,
        count(*) filter (
            where m.created_at > now() - interval '14 days'
        ) as recent_message_count
    from public.community_messages m
    where m.thread_id = t.id and m.deleted_at is null
) s
-- The faces on a card: whoever posted most recently, four at most.
left join lateral (
    select jsonb_agg(
        jsonb_build_object(
            'username', pp.username,
            'avatar_url', pp.avatar_url,
            'accent', pp.accent
        )
        order by x.last_posted_at desc
    ) as contributors
    from (
        select m.author_id, max(m.created_at) as last_posted_at
        from public.community_messages m
        where m.thread_id = t.id
          and m.deleted_at is null
          and m.author_id is not null
        group by m.author_id
        order by last_posted_at desc
        limit 4
    ) x
    join public.profiles pp on pp.id = x.author_id
) c on true;

revoke all on public.community_thread_cards from anon, authenticated;

-- The thread and its opening message together, as create_community_thread
-- does for a game.
create function public.create_topic_thread(
    p_author_id uuid,
    p_topic text,
    p_title text,
    p_body jsonb
)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_thread_id bigint;
begin
    insert into public.community_threads (subject_kind, topic, title, author_id)
    values ('topic', p_topic, p_title, p_author_id)
    returning id into v_thread_id;

    insert into public.community_messages (thread_id, author_id, body, is_opening)
    values (v_thread_id, p_author_id, p_body, true);

    return v_thread_id;
end;
$$;

revoke execute on function public.create_topic_thread(uuid, text, text, jsonb)
    from anon, authenticated, public;

-- Search finds every thread but the patch notes, which have a place of
-- their own. Same arguments and answer shape as before.
create or replace function public.community_thread_search(p_query text)
returns setof bigint
language sql
stable
set search_path = pg_catalog, public
set plan_cache_mode = force_custom_plan
as $$
    with term as (
        select '%' || replace(replace(replace(p_query, '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
    ),
    found as (
        select t.id
        from public.community_threads t, term
        where t.title ilike term.pattern
        union
        select t.id
        from public.games g
        join public.community_threads t on t.game_id = g.id, term
        where g.title ilike term.pattern
        union
        select m.thread_id
        from public.community_messages m, term
        where m.deleted_at is null
          and m.plain_text ilike term.pattern
    )
    select t.id
    from public.community_threads t
    join found on found.id = t.id
    where t.subject_kind <> 'patch_notes';
$$;

revoke execute on function public.community_thread_search(text)
    from anon, authenticated, public;

-- The newest replies anywhere but the patch notes.
create or replace function public.community_latest_replies(p_limit int, p_show_sexual boolean)
returns table (
    id bigint,
    thread_id bigint,
    thread_title text,
    body jsonb,
    created_at timestamptz,
    author_id uuid,
    author_username text,
    author_first_name text,
    author_avatar_url text,
    author_accent text
)
language sql
stable
set search_path = pg_catalog, public
as $$
    select
        m.id,
        t.id,
        t.title,
        m.body,
        m.created_at,
        m.author_id,
        p.username,
        p.first_name,
        p.avatar_url,
        p.accent
    from public.community_messages m
    join public.community_threads t on t.id = m.thread_id
    left join public.games g on g.id = t.game_id
    left join public.profiles p on p.id = m.author_id
    where not m.is_opening
      and m.deleted_at is null
      and t.subject_kind <> 'patch_notes'
      and (p_show_sexual or not coalesce(g.has_sexual_content, false))
    order by m.created_at desc, m.id desc
    limit p_limit;
$$;

revoke execute on function public.community_latest_replies(int, boolean)
    from anon, authenticated, public;

-- Starting a topic thread earns what starting a game thread does.
create or replace function public.xp_from_community_threads()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    if tg_op = 'DELETE' then
        perform public.revoke_xp_key('thread:' || old.id);
    elsif new.subject_kind <> 'patch_notes' then
        perform public.award_xp(new.author_id, 'thread', 'thread:' || new.id,
            jsonb_build_object('thread', new.id));
    end if;
    return null;
end;
$$;

revoke execute on function public.xp_from_community_threads()
    from anon, authenticated, public;
