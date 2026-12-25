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
-- five games played or being played, and three ratings, reviews or posts
-- between them. Never one who was asked before, or who has already said.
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
      and (select count(distinct l.game_id) from public.game_logs l
           where l.user_id = p.id and l.status in ('played', 'playing')) >= 5
      and (select count(distinct l.game_id) from public.game_logs l
           where l.user_id = p.id and l.rating is not null)
          + (select count(*) from public.reviews r where r.user_id = p.id)
          + (select count(*) from public.community_messages m
             where m.author_id = p.id and m.deleted_at is null) >= 3
    order by p.last_seen_at desc, p.id
    limit p_limit;
$$;

revoke execute on function public.feedback_ask_members(timestamptz, int)
    from anon, authenticated, public;
