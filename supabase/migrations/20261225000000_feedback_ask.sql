-- The one time a member is asked, in the bell, how they find PlayRates.

set search_path = pg_catalog, public;

-- Who has been asked. The notification goes when old ones are cleared out,
-- so it can't be what remembers.
create table public.feedback_asks (
    user_id uuid primary key references public.profiles (id) on delete cascade,
    asked_at timestamptz not null default now()
);
alter table public.feedback_asks enable row level security;
revoke all on public.feedback_asks from anon, authenticated;

-- Members who have been here a few days and used it enough to have a view:
-- ten things done, by the same log the admin's activity reads. An import
-- writes a row for every game, so it's the separate minutes that count, and
-- a whole Steam library comes to one or two. Never one who was asked before,
-- or who has already said.
create or replace function public.feedback_ask_members(
    p_now timestamptz default now(), p_limit int default 200
)
returns setof uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select p.id
    from public.profiles p
    where p.last_seen_at >= p_now - interval '7 days'
      and p.created_at <= p_now - interval '3 days'
      and not exists (select 1 from public.feedback_asks a where a.user_id = p.id)
      and not exists (select 1 from public.feedback f where f.user_id = p.id)
      and (select count(distinct date_trunc('minute', e.created_at))
           from public.activity_events e
           where e.actor_id = p.id
             and e.kind in (
                 'log_added', 'log_updated', 'review_posted', 'review_edited',
                 'review_upvoted', 'thread_created', 'message_posted',
                 'message_upvoted', 'list_created', 'list_updated',
                 'list_game_added', 'list_loved', 'g25_picked', 'g25_loved',
                 'friend_requested', 'friend_accepted'
             )) >= 10
    order by p.last_seen_at desc, p.id
    limit p_limit;
$$;

revoke execute on function public.feedback_ask_members(timestamptz, int)
    from anon, authenticated, public;
