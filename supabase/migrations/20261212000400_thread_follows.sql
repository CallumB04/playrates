-- Following a thread. Someone who replied at the top level was never told
-- the thread moved on, and four testers missed replies meant for them.
-- Posting in a thread follows it; following can be turned off from the
-- thread and stays off. Followers hear once per thread until they look:
-- a count that grows while unread, like the thread activity row.

set search_path = pg_catalog, public;

create table public.thread_follows (
    user_id uuid not null references public.profiles (id) on delete cascade,
    thread_id bigint not null references public.community_threads (id) on delete cascade,
    following boolean not null default true,
    created_at timestamptz not null default now(),
    primary key (user_id, thread_id)
);

create index thread_follows_thread_idx
    on public.thread_follows (thread_id) where following;

alter table public.thread_follows enable row level security;
revoke all on public.thread_follows from anon, authenticated;

-- One row per follower and thread: counts up while unread, starts again at
-- one once read. Returns the count, so the first of a batch can send an
-- email and the rest stay quiet. A new function beside
-- bump_community_thread_activity, which returns nothing.
create function public.bump_followed_thread(
    p_user_id uuid,
    p_dedupe_key text,
    p_data jsonb
)
returns int
language sql
security definer
set search_path = pg_catalog, public
as $$
    insert into public.notifications (user_id, kind, data, dedupe_key)
    values (
        p_user_id,
        'community_thread_activity',
        p_data || '{"count": 1}'::jsonb,
        p_dedupe_key
    )
    on conflict (user_id, dedupe_key) where dedupe_key is not null
    do update set
        data = case
            when notifications.read_at is null and notifications.archived_at is null
                then excluded.data || jsonb_build_object(
                    'count',
                    coalesce((notifications.data ->> 'count')::int, 0) + 1
                )
            else excluded.data
        end,
        read_at = null,
        archived_at = null,
        created_at = now()
    returning (data ->> 'count')::int;
$$;

revoke execute on function public.bump_followed_thread(uuid, text, jsonb)
    from anon, authenticated, public;
