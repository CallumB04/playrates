-- A giveaway: a kind of event. Every member has a ticket, and another for
-- each friend who joins with their link while it's on. When it ends, one
-- prize is drawn at random from every ticket and a second goes to whoever
-- brought the most friends.
--
-- Tickets are counted from the members themselves rather than kept in a
-- table: a friend counts once they've confirmed their email, and a ticket
-- can't outlive the account it was for.

set search_path = pg_catalog, public;

alter table public.events drop constraint events_kind;
alter table public.events add constraint events_kind
    check (kind in ('awards', 'showcase', 'giveaway'));

create table public.giveaways (
    event_id bigint primary key references public.events (id) on delete cascade,
    -- In whole pounds.
    draw_prize int not null,
    invite_prize int not null,
    -- How many members unlock the surprise.
    goal int not null,
    constraint giveaways_prizes check (draw_prize > 0 and invite_prize > 0),
    constraint giveaways_goal check (goal > 0)
);

-- Accounts that can't win: ours, and any made to cheat.
create table public.giveaway_exclusions (
    event_id bigint not null
        references public.giveaways (event_id) on delete cascade,
    user_id uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (event_id, user_id)
);

create index giveaway_exclusions_user_idx
    on public.giveaway_exclusions (user_id);

-- Who won what. A prize drawn again keeps the row it replaces, so the same
-- person can't come up twice for it.
create table public.giveaway_winners (
    id bigint generated always as identity primary key,
    event_id bigint not null
        references public.giveaways (event_id) on delete cascade,
    prize text not null,
    -- Null once they've left.
    user_id uuid references public.profiles (id) on delete set null,
    tickets int not null,
    friends int not null,
    -- As they stood when it was drawn.
    entrants int not null,
    total_tickets int not null,
    -- Off for a winner who'd rather not be named.
    named boolean not null default true,
    drawn_at timestamptz not null default now(),
    replaced_at timestamptz,
    constraint giveaway_winners_prize check (prize in ('draw', 'invites'))
);

create unique index giveaway_winners_one_each
    on public.giveaway_winners (event_id, prize) where replaced_at is null;
create index giveaway_winners_user_idx on public.giveaway_winners (user_id);

-- What everyone has been told, claimed before it's sent: a job run twice
-- says it once.
create table public.giveaway_sends (
    event_id bigint not null
        references public.giveaways (event_id) on delete cascade,
    stage text not null,
    sent_at timestamptz not null default now(),
    primary key (event_id, stage)
);

alter table public.giveaways enable row level security;
alter table public.giveaway_exclusions enable row level security;
alter table public.giveaway_winners enable row level security;
alter table public.giveaway_sends enable row level security;
revoke all on public.giveaways from anon, authenticated;
revoke all on public.giveaway_exclusions from anon, authenticated;
revoke all on public.giveaway_winners from anon, authenticated;
revoke all on public.giveaway_sends from anon, authenticated;

create index if not exists profiles_referred_by_idx
    on public.profiles (referred_by) where referred_by is not null;

-- Everyone with a ticket, and how many. Confirmed before it ended, and not
-- banned; `excluded` ones are here to be told so, and out of every count.
create function public.giveaway_entries(p_event bigint)
returns table (
    user_id uuid,
    tickets int,
    friends int,
    last_friend_at timestamptz,
    excluded boolean
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    with ev as (
        select e.id, e.starts_at, coalesce(e.ends_at, 'infinity') as ends_at
        from public.events e
        join public.giveaways g on g.event_id = e.id
        where e.id = p_event
    ),
    members as (
        select p.id, p.referred_by, p.created_at, u.email_confirmed_at
        from public.profiles p
        join auth.users u on u.id = p.id
        cross join ev
        where u.email_confirmed_at < ev.ends_at
          and (u.banned_until is null or u.banned_until < now())
    ),
    brought as (
        select m.referred_by as id, count(*)::int as friends,
               max(greatest(m.created_at, m.email_confirmed_at)) as last_at
        from members m
        cross join ev
        where m.referred_by is not null and m.created_at >= ev.starts_at
        group by m.referred_by
    )
    select m.id, 1 + coalesce(b.friends, 0), coalesce(b.friends, 0),
           b.last_at, x.user_id is not null
    from members m
    left join brought b on b.id = m.id
    left join public.giveaway_exclusions x
        on x.event_id = p_event and x.user_id = m.id;
$$;

-- The figures on the page: how many are in, their tickets, and how many
-- members there are towards the goal.
create function public.giveaway_totals(p_event bigint)
returns table (entrants int, tickets int, members int)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select count(*) filter (where not e.excluded)::int,
           coalesce(sum(e.tickets) filter (where not e.excluded), 0)::int,
           count(*)::int
    from public.giveaway_entries(p_event) e;
$$;

-- Most friends first. Level, whoever got there first is ahead.
create function public.giveaway_board(p_event bigint, p_limit int)
returns table (user_id uuid, friends int, tickets int, rank int)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select e.user_id, e.friends, e.tickets,
           row_number() over (
               order by e.friends desc, e.last_friend_at, e.user_id
           )::int
    from public.giveaway_entries(p_event) e
    where e.friends > 0 and not e.excluded
    order by 4
    limit p_limit;
$$;

-- One member's own: their tickets, and where they stand once they've
-- brought someone.
create function public.giveaway_standing(p_event bigint, p_user uuid)
returns table (tickets int, friends int, rank int, excluded boolean)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select e.tickets, e.friends,
           (select b.rank from public.giveaway_board(p_event, null) b
            where b.user_id = p_user),
           e.excluded
    from public.giveaway_entries(p_event) e
    where e.user_id = p_user;
$$;

-- Picks one prize's winner. Never someone it has already gone to, or an
-- excluded account.
create function public.pick_giveaway_winner(p_event bigint, p_prize text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
    v_entrants int;
    v_total int;
    v_user uuid;
    v_tickets int;
    v_friends int;
begin
    select t.entrants, t.tickets into v_entrants, v_total
    from public.giveaway_totals(p_event) t;

    if p_prize = 'invites' then
        select b.user_id, b.tickets, b.friends
        into v_user, v_tickets, v_friends
        from public.giveaway_board(p_event, null) b
        where not exists (
            select 1 from public.giveaway_winners w
            where w.event_id = p_event and w.prize = p_prize
              and w.user_id = b.user_id)
        order by b.rank
        limit 1;
    else
        -- One statement, so nobody can leave between the count and the pick.
        with hat as materialized (
            select e.user_id, e.tickets, e.friends,
                   sum(e.tickets) over (order by e.user_id) as upto
            from public.giveaway_entries(p_event) e
            where not e.excluded
              and not exists (
                  select 1 from public.giveaway_winners w
                  where w.event_id = p_event and w.prize = p_prize
                    and w.user_id = e.user_id)
        ),
        -- Seven random bytes over a few hundred tickets: as good as even.
        mark as materialized (
            select ('x' || encode(gen_random_bytes(7), 'hex'))::bit(56)::bigint
                   % max(h.upto)::bigint as at
            from hat h
            having count(*) > 0
        )
        select h.user_id, h.tickets, h.friends
        into v_user, v_tickets, v_friends
        from hat h, mark m
        where h.upto > m.at
        order by h.upto
        limit 1;
    end if;

    if v_user is null then
        return;
    end if;
    insert into public.giveaway_winners
        (event_id, prize, user_id, tickets, friends, entrants, total_tickets)
    values
        (p_event, p_prize, v_user, v_tickets, v_friends, v_entrants, v_total);
end;
$$;

-- Both prizes, once it has ended. Run twice, or by two at once, it draws
-- once. True when this is the run that drew.
create function public.draw_giveaway(p_event bigint)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_ends timestamptz;
begin
    perform 1 from public.giveaways where event_id = p_event for update;
    if not found then
        return false;
    end if;
    select ends_at into v_ends from public.events where id = p_event;
    if v_ends is null or v_ends > now() then
        return false;
    end if;
    if exists (select 1 from public.giveaway_winners where event_id = p_event) then
        return false;
    end if;
    perform public.pick_giveaway_winner(p_event, 'draw');
    perform public.pick_giveaway_winner(p_event, 'invites');
    return exists (
        select 1 from public.giveaway_winners where event_id = p_event);
end;
$$;

-- A prize nobody claimed, drawn again. The service decides when it may.
create function public.redraw_giveaway(p_event bigint, p_prize text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    perform 1 from public.giveaways where event_id = p_event for update;
    update public.giveaway_winners
    set replaced_at = now()
    where event_id = p_event and prize = p_prize and replaced_at is null;
    if not found then
        raise exception 'nothing drawn yet for %', p_prize;
    end if;
    perform public.pick_giveaway_winner(p_event, p_prize);
end;
$$;

-- "+3 giveaway tickets": one row that counts up while it's unread. Once
-- read it stays as it was, and the next friend starts another. Returns the
-- count.
create function public.bump_giveaway_friends(
    p_user uuid,
    p_event bigint,
    p_username text,
    p_data jsonb
)
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_id bigint;
    v_data jsonb;
begin
    perform pg_advisory_xact_lock(hashtextextended('giveaway:' || p_user, 0));
    select n.id, n.data into v_id, v_data
    from public.notifications n
    where n.user_id = p_user and n.kind = 'giveaway_friends'
      and n.read_at is null and n.archived_at is null
      and (n.data ->> 'eventId')::bigint = p_event
    order by n.id desc
    limit 1;

    if v_id is null then
        insert into public.notifications (user_id, kind, data)
        values (p_user, 'giveaway_friends', p_data || jsonb_build_object(
            'eventId', p_event, 'count', 1, 'names', jsonb_build_array(p_username)));
        return 1;
    end if;

    update public.notifications
    set data = p_data || jsonb_build_object(
            'eventId', p_event,
            'count', (v_data ->> 'count')::int + 1,
            -- The newest three; the rest are "and 7 others".
            'names', (
                select jsonb_agg(t.name order by t.n)
                from (
                    select p_username as name, 0 as n
                    union all
                    select x.name, x.n
                    from jsonb_array_elements_text(v_data -> 'names')
                        with ordinality as x (name, n)
                    where x.n <= 2
                ) t)),
        created_at = now()
    where id = v_id;
    return (v_data ->> 'count')::int + 1;
end;
$$;

revoke execute on function public.giveaway_entries(bigint) from anon, authenticated, public;
revoke execute on function public.giveaway_totals(bigint) from anon, authenticated, public;
revoke execute on function public.giveaway_board(bigint, int) from anon, authenticated, public;
revoke execute on function public.giveaway_standing(bigint, uuid) from anon, authenticated, public;
revoke execute on function public.pick_giveaway_winner(bigint, text) from anon, authenticated, public;
revoke execute on function public.draw_giveaway(bigint) from anon, authenticated, public;
revoke execute on function public.redraw_giveaway(bigint, text) from anon, authenticated, public;
revoke execute on function public.bump_giveaway_friends(uuid, bigint, text, jsonb) from anon, authenticated, public;
