-- Members can be 13, and the launch rehearsal found no way to stop someone.
-- A block is one-way to make and two-way in effect: neither sees the other's
-- threads, replies or reactions, and neither can send the other anything.
-- Who may send a friend request becomes a setting, and a declined request
-- is kept as 'declined' so it can't simply be sent again.

set search_path = pg_catalog, public;

create table public.blocks (
    blocker_id uuid not null references public.profiles (id) on delete cascade,
    blocked_id uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    constraint blocks_not_self check (blocker_id <> blocked_id)
);

create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;

alter table public.friendships drop constraint friendships_status;
alter table public.friendships add constraint friendships_status
    check (status in ('pending', 'accepted', 'declined'));

alter table public.profiles
    add column friend_requests_from text not null default 'everyone'
    constraint profiles_friend_requests_from
        check (friend_requests_from in ('everyone', 'friends_of_friends', 'nobody'));

-- Whether two people have a friend in common, for "friends of friends".
create or replace function public.have_mutual_friend(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select exists (
        select 1
        from public.friend_edges x
        join public.friend_edges y on y.friend_id = x.friend_id
        where x.user_id = p_a and x.status = 'accepted'
          and y.user_id = p_b and y.status = 'accepted'
    );
$$;

revoke execute on function public.have_mutual_friend(uuid, uuid)
    from anon, authenticated, public;
