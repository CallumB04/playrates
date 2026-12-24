-- What members send through "Send feedback": how likely they are to
-- recommend PlayRates, an idea, a problem, or both.

set search_path = pg_catalog, public;

create table public.feedback (
    id bigint generated always as identity primary key,
    -- Goes with the account.
    user_id uuid not null references public.profiles (id) on delete cascade,
    rating smallint,
    kind text,
    message text,
    -- The page they were on: a path, never its search terms.
    page text,
    created_at timestamptz not null default now(),
    -- When an admin read it; null while it waits.
    read_at timestamptz,
    constraint feedback_rating check (rating between 1 and 5),
    constraint feedback_kind check (kind in ('idea', 'problem', 'other')),
    -- A kind is the message's, so they come together or not at all.
    constraint feedback_message check ((message is null) = (kind is null)
        and char_length(message) between 1 and 2000),
    constraint feedback_says_something check (rating is not null or message is not null),
    constraint feedback_page check (char_length(page) <= 200)
);
create index feedback_user_idx on public.feedback (user_id, created_at desc);
create index feedback_recent_idx on public.feedback (created_at desc, id desc);
create index feedback_waiting_idx on public.feedback (created_at desc) where read_at is null;

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

-- How people score PlayRates, each by the latest score they gave: now, how
-- many gave each, and where the average stood at the end of each week.
create or replace function public.feedback_summary(p_weeks int default 12)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with latest as (
        select distinct on (user_id) rating
        from public.feedback
        where rating is not null
        order by user_id, created_at desc, id desc
    ),
    weeks as (
        select least(now(), date_trunc('week', now()) + interval '1 week' - i * interval '1 week') as at
        from generate_series(0, p_weeks - 1) i
    ),
    trend as (
        select w.at, avg(s.rating) as average, count(s.rating) as people
        from weeks w
        cross join lateral (
            select distinct on (f.user_id) f.rating
            from public.feedback f
            where f.rating is not null and f.created_at < w.at
            order by f.user_id, f.created_at desc, f.id desc
        ) s
        group by w.at
    )
    select jsonb_build_object(
        'average', (select round(avg(rating), 2) from latest),
        'people', (select count(*) from latest),
        'scores', (select jsonb_agg((select count(*) from latest l where l.rating = r) order by r)
                   from generate_series(1, 5) r),
        'trend', (select coalesce(jsonb_agg(jsonb_build_object(
                      'at', at, 'average', round(average, 2), 'people', people) order by at), '[]')
                  from trend));
$$;

revoke execute on function public.feedback_summary(int) from anon, authenticated, public;
