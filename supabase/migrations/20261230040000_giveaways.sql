-- A giveaway: a kind of event. Every member has a ticket, and another for
-- each friend who joins with their link while it's on. When it ends, one
-- prize is drawn at random from every ticket and a second goes to whoever
-- brought the most friends: two of them, if more than one is level.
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
    constraint giveaways_prizes check (draw_prize > 0 and invite_prize > 0)
);

-- Accounts that can't win a prize: ours, any made to cheat, and people close
-- to us, who can still win the one that isn't luck.
create table public.giveaway_exclusions (
    event_id bigint not null
        references public.giveaways (event_id) on delete cascade,
    user_id uuid not null references public.profiles (id) on delete cascade,
    prize text not null,
    created_at timestamptz not null default now(),
    primary key (event_id, user_id, prize),
    constraint giveaway_exclusions_prize check (prize in ('draw', 'invites'))
);

create index giveaway_exclusions_user_idx
    on public.giveaway_exclusions (user_id);

-- Who won what: one for the draw, and up to two for the friends invited. A
-- prize drawn again keeps the row it replaces, so the same person can't come
-- up twice for it.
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

create unique index giveaway_winners_one_draw
    on public.giveaway_winners (event_id) where prize = 'draw' and replaced_at is null;
create unique index giveaway_winners_once_each
    on public.giveaway_winners (event_id, prize, user_id);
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
-- banned. `excluded` can't win the draw, and is out of its counts;
-- `off_board` can't win for friends invited.
create function public.giveaway_entries(p_event bigint)
returns table (
    user_id uuid,
    tickets int,
    friends int,
    last_friend_at timestamptz,
    excluded boolean,
    off_board boolean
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
           b.last_at,
           exists (select 1 from public.giveaway_exclusions x
                   where x.event_id = p_event and x.user_id = m.id
                     and x.prize = 'draw'),
           exists (select 1 from public.giveaway_exclusions x
                   where x.event_id = p_event and x.user_id = m.id
                     and x.prize = 'invites')
    from members m
    left join brought b on b.id = m.id;
$$;

-- How many are in the draw, and their tickets.
create function public.giveaway_totals(p_event bigint)
returns table (entrants int, tickets int)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select count(*)::int, coalesce(sum(e.tickets), 0)::int
    from public.giveaway_entries(p_event) e
    where not e.excluded;
$$;

-- Most friends first. Level, they share a rank, listed by who got there
-- first; `place` is their line on the list, which nobody shares.
create function public.giveaway_board(p_event bigint, p_limit int)
returns table (user_id uuid, friends int, tickets int, rank int, place int)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select e.user_id, e.friends, e.tickets,
           rank() over (order by e.friends desc)::int,
           row_number() over (
               order by e.friends desc, e.last_friend_at, e.user_id
           )::int
    from public.giveaway_entries(p_event) e
    where e.friends > 0 and not e.off_board
    order by 5
    limit p_limit;
$$;

-- One member's own: their tickets, and where they stand once they've
-- brought someone.
create function public.giveaway_standing(p_event bigint, p_user uuid)
returns table (
    tickets int, friends int, rank int, place int, excluded boolean
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select e.tickets, e.friends, b.rank, b.place, e.excluded
    from public.giveaway_entries(p_event) e
    left join public.giveaway_board(p_event, null) b on b.user_id = e.user_id
    where e.user_id = p_user;
$$;

-- Picks a winner of one prize. Never someone it has already gone to, or an
-- excluded account. Between people level for the most friends, at random.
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
        order by b.friends desc, gen_random_bytes(8)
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

-- Both prizes, once it has ended: the second goes to two people when two or
-- more are level at the top. Run twice, or by two at once, it draws once.
-- True when this is the run that drew.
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
    if (select count(*) from public.giveaway_board(p_event, null) b
        where b.rank = 1) > 1 then
        perform public.pick_giveaway_winner(p_event, 'invites');
    end if;
    return exists (
        select 1 from public.giveaway_winners where event_id = p_event);
end;
$$;

-- A prize its winner never claimed, drawn again. The service decides when
-- it may.
create function public.redraw_giveaway(p_event bigint, p_winner bigint)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_prize text;
begin
    perform 1 from public.giveaways where event_id = p_event for update;
    update public.giveaway_winners
    set replaced_at = now()
    where id = p_winner and event_id = p_event and replaced_at is null
    returning prize into v_prize;
    if not found then
        raise exception 'no such winner: %', p_winner;
    end if;
    perform public.pick_giveaway_winner(p_event, v_prize);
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
revoke execute on function public.redraw_giveaway(bigint, bigint) from anon, authenticated, public;
revoke execute on function public.bump_giveaway_friends(uuid, bigint, text, jsonb) from anon, authenticated, public;
