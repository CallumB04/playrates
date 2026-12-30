-- A thread nobody answers is how a newcomer decides nobody is here. The
-- admin overview lists them until someone replies.

set search_path = pg_catalog, public;

create or replace function public.admin_unanswered_threads(
    p_since timestamptz,
    p_limit int
)
-- `total` is how many there are, however few are asked for.
returns table (id bigint, title text, author text, created_at timestamptz, total bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select t.id, t.title, p.username::text, t.created_at, count(*) over ()
    from public.community_threads t
    -- An admin's own thread isn't waiting on an admin.
    join public.profiles p on p.id = t.author_id and not p.is_admin
    where t.created_at >= p_since
      and t.subject_kind <> 'patch_notes'
      and exists (
          select 1 from public.community_messages m
          where m.thread_id = t.id and m.is_opening and m.deleted_at is null
      )
      -- Adding to your own thread isn't an answer.
      and not exists (
          select 1 from public.community_messages m
          where m.thread_id = t.id
            and not m.is_opening
            and m.deleted_at is null
            and m.author_id is distinct from t.author_id
      )
    order by t.created_at desc
    limit p_limit;
$$;
revoke execute on function public.admin_unanswered_threads(timestamptz, int)
    from anon, authenticated, public;
