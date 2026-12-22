-- A daily chest: once a day, in the member's own time zone, a few tokens.
-- Its step (1 to 5) grows with each day in a row it's opened and slips back
-- one for each day missed; the API works the step and the amount out and
-- this keeps one opening a day, paid once. The ledger keeps the payout, so
-- the chests themselves only need the last few weeks.

set search_path = pg_catalog, public;

create table public.daily_chests (
    user_id uuid not null references public.profiles (id) on delete cascade,
    -- The member's local date it was opened on.
    day date not null,
    step smallint not null,
    tokens smallint not null,
    opened_at timestamptz not null default now(),
    primary key (user_id, day),
    constraint daily_chests_step check (step between 1 and 5),
    constraint daily_chests_tokens check (tokens between 1 and 7)
);

alter table public.daily_chests enable row level security;
revoke all on public.daily_chests from anon, authenticated;

-- Opens the day's chest, or hands back the one already opened that day,
-- so a second tap or a second tab never pays twice.
create or replace function public.open_daily_chest(
    p_user uuid,
    p_day date,
    p_step smallint,
    p_tokens smallint
)
returns table (day date, step smallint, tokens smallint, fresh boolean)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    insert into public.daily_chests (user_id, day, step, tokens)
    values (p_user, p_day, p_step, p_tokens)
    on conflict on constraint daily_chests_pkey do nothing;

    if found then
        perform public.award_tokens(p_user, 'chest', 'chest:' || p_day, p_tokens);
        return query select p_day, p_step, p_tokens, true;
    else
        return query
        select c.day, c.step, c.tokens, false
        from public.daily_chests c
        where c.user_id = p_user and c.day = p_day;
    end if;
end;
$$;

revoke execute on function public.open_daily_chest(uuid, date, smallint, smallint)
    from anon, authenticated, public;

create or replace function public.prune_old_rows(p_batch int default 5000)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    errors int;
    browser int;
    events int;
    emails int;
    notices int;
    chests int;
begin
    -- Errors are for fixing what broke lately; three months is plenty.
    delete from public.server_errors
    where id in (
        select id from public.server_errors
        where created_at < now() - interval '90 days'
        limit p_batch
    );
    get diagnostics errors = row_count;

    delete from public.client_errors
    where id in (
        select id from public.client_errors
        where created_at < now() - interval '90 days'
        limit p_batch
    );
    get diagnostics browser = row_count;

    -- The admin's game feed looks back months, not years.
    delete from public.game_events
    where id in (
        select id from public.game_events
        where created_at < now() - interval '2 years'
        limit p_batch
    );
    get diagnostics events = row_count;

    -- Names and addresses, so no longer than the Emails page looks back.
    delete from public.email_messages
    where id in (
        select id from public.email_messages
        where sent_at < now() - interval '30 days'
        limit p_batch
    );
    get diagnostics emails = row_count;

    -- Read or cleared, and two months old. Anything unread stays, a friend
    -- request waiting on an answer included.
    delete from public.notifications
    where id in (
        select id from public.notifications
        where created_at < now() - interval '60 days'
          and (read_at is not null or archived_at is not null)
        limit p_batch
    );
    get diagnostics notices = row_count;

    -- A chest that old can't count towards a run; the ledger keeps its pay.
    delete from public.daily_chests
    where (user_id, day) in (
        select user_id, day from public.daily_chests
        where day < current_date - 60
        limit p_batch
    );
    get diagnostics chests = row_count;

    return jsonb_build_object(
        'serverErrors', errors,
        'clientErrors', browser,
        'gameEvents', events,
        'emailMessages', emails,
        'notifications', notices,
        'dailyChests', chests
    );
end;
$$;

revoke execute on function public.prune_old_rows(int)
    from anon, authenticated, public;
