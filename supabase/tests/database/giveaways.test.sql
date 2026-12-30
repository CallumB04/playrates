-- A giveaway counts a ticket for everyone with a confirmed email and one for
-- each friend they brought while it was on, draws once it's over and once
-- only, and keeps all of it from the browser.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(35);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select ('a000000' || n || '-0000-4000-8000-000000000000')::uuid,
       'g' || n || '@test.test',
       case when n = 9 then null else now() - interval '1 day' end,
       jsonb_build_object('username', 'give_' || n)
from generate_series(1, 9) n;

create function pg_temp.id(n int) returns uuid language sql as
    $$ select ('a000000' || n || '-0000-4000-8000-000000000000')::uuid $$;

insert into public.events (slug, kind, name, starts_at, ends_at)
values ('test-giveaway', 'giveaway', 'Test', now() - interval '10 days',
        now() + interval '1 day');
insert into public.giveaways (event_id, draw_prize, invite_prize)
select id, 20, 10 from public.events where slug = 'test-giveaway';

create function pg_temp.ev() returns bigint language sql as
    $$ select id from public.events where slug = 'test-giveaway' $$;

-- Only these are in it, whoever else the database holds.
insert into public.giveaway_exclusions (event_id, user_id, prize)
select pg_temp.ev(), p.id, prize
from public.profiles p, unnest(array['draw', 'invites']) prize
where p.id::text not like 'a000000%';

update public.profiles set created_at = now() - interval '2 days'
where id::text like 'a000000%';
-- One brings three, and two of theirs are counted; two brings one from
-- before it began and one since.
update public.profiles set referred_by = pg_temp.id(1)
where id in (pg_temp.id(3), pg_temp.id(4), pg_temp.id(9));
update public.profiles set referred_by = pg_temp.id(2)
where id in (pg_temp.id(5), pg_temp.id(6));
update public.profiles set created_at = now() - interval '40 days'
where id = pg_temp.id(6);

select is(
    (select tickets from public.giveaway_standing(pg_temp.ev(), pg_temp.id(1))),
    3, 'one ticket, and one for each friend with a confirmed email');
select is(
    (select tickets from public.giveaway_standing(pg_temp.ev(), pg_temp.id(2))),
    2, 'a friend from before it began is no ticket');
select is(
    (select tickets from public.giveaway_standing(pg_temp.ev(), pg_temp.id(7))),
    1, 'everyone has one');
select is_empty(
    $$select * from public.giveaway_standing(pg_temp.ev(), pg_temp.id(9))$$,
    'an email never confirmed has none');
select results_eq(
    $$select user_id, friends, rank from public.giveaway_board(pg_temp.ev(), 10)$$,
    $$values (pg_temp.id(1), 2, 1), (pg_temp.id(2), 1, 2)$$,
    'the board runs by friends brought');
select results_eq(
    $$select entrants, tickets from public.giveaway_totals(pg_temp.ev())$$,
    $$values (8, 11)$$,
    'the totals are everyone who can win');

update auth.users set banned_until = now() + interval '1 year'
where id = pg_temp.id(4);
select is(
    (select tickets from public.giveaway_standing(pg_temp.ev(), pg_temp.id(1))),
    2, 'a banned friend stops counting');
select is_empty(
    $$select * from public.giveaway_standing(pg_temp.ev(), pg_temp.id(4))$$,
    'and has no ticket');
update auth.users set banned_until = null where id = pg_temp.id(4);

insert into public.giveaway_exclusions (event_id, user_id, prize)
values (pg_temp.ev(), pg_temp.id(8), 'draw');
select is(
    (select entrants from public.giveaway_totals(pg_temp.ev())),
    7, 'an account left out of the draw is in no count');
insert into public.giveaway_exclusions (event_id, user_id, prize)
values (pg_temp.ev(), pg_temp.id(1), 'draw');
select is(
    (select rank from public.giveaway_standing(pg_temp.ev(), pg_temp.id(1))),
    1, 'someone out of the draw can still win for friends invited');
update public.giveaway_exclusions set prize = 'invites'
where user_id = pg_temp.id(1);
select results_eq(
    $$select user_id from public.giveaway_board(pg_temp.ev(), 10)$$,
    $$values (pg_temp.id(2))$$,
    'and someone out of that is off the board');
delete from public.giveaway_exclusions where user_id = pg_temp.id(1);

select is(public.draw_giveaway(pg_temp.ev()), false,
    'it can''t be drawn before it ends');
select is_empty(
    $$select 1 from public.giveaway_winners where event_id = pg_temp.ev()$$,
    'so nobody has won');
select throws_ok(
    $$select public.redraw_giveaway(pg_temp.ev(), 1)$$,
    'P0001', null, 'and there is nobody to replace');

-- Someone who confirms after the end isn't in it.
update public.events set ends_at = now() - interval '1 hour'
where id = pg_temp.ev();
update auth.users set email_confirmed_at = now() where id = pg_temp.id(7);
select is_empty(
    $$select * from public.giveaway_standing(pg_temp.ev(), pg_temp.id(7))$$,
    'confirmed after the end is too late');

select is(public.draw_giveaway(pg_temp.ev()), true, 'over, it draws');
select is(public.draw_giveaway(pg_temp.ev()), false, 'and once only');
select is(
    (select count(*)::int from public.giveaway_winners
     where event_id = pg_temp.ev()), 2, 'one winner for each prize');
select is(
    (select user_id from public.giveaway_winners
     where event_id = pg_temp.ev() and prize = 'invites'),
    pg_temp.id(1), 'most friends wins the second');
select ok(
    (select user_id from public.giveaway_winners
     where event_id = pg_temp.ev() and prize = 'draw')
        in (pg_temp.id(1), pg_temp.id(2), pg_temp.id(3), pg_temp.id(4),
            pg_temp.id(5), pg_temp.id(6)),
    'the draw is from those who can win');
select throws_ok(
    $$insert into public.giveaway_winners
        (event_id, prize, user_id, tickets, friends, entrants, total_tickets)
      values (pg_temp.ev(), 'draw', pg_temp.id(2), 1, 0, 1, 1)$$,
    '23505', null, 'a prize has one holder at a time');

create function pg_temp.again() returns void language sql as $$
    select public.redraw_giveaway(pg_temp.ev(), id)
    from public.giveaway_winners
    where event_id = pg_temp.ev() and prize = 'draw' and replaced_at is null
$$;
-- Six could win the draw: picked again and again, each comes up once.
do $$ begin
    for i in 1..5 loop
        perform pg_temp.again();
    end loop;
end $$;
select is(
    (select count(distinct user_id)::int from public.giveaway_winners
     where event_id = pg_temp.ev() and prize = 'draw'),
    6, 'nobody comes up twice for the same prize');
select lives_ok(
    $$select pg_temp.again()$$,
    'with nobody left to pick, it leaves the prize empty');

delete from auth.users where id = pg_temp.id(1);
select is(
    (select count(*)::int from public.giveaway_winners
     where event_id = pg_temp.ev() and prize = 'invites' and user_id is null),
    1, 'a winner who leaves is forgotten, and the result stays');

-- Level at the top: two of them win, whoever they are, and no more.
insert into public.events (slug, kind, name, starts_at, ends_at)
values ('test-level', 'giveaway', 'Level', now() - interval '20 days',
        now() - interval '1 minute');
insert into public.giveaways (event_id, draw_prize, invite_prize)
select id, 20, 10 from public.events where slug = 'test-level';
create function pg_temp.level() returns bigint language sql as
    $$ select id from public.events where slug = 'test-level' $$;
insert into public.giveaway_exclusions (event_id, user_id, prize)
select pg_temp.level(), p.id, 'invites' from public.profiles p
where p.id::text not like 'a000000%';
update public.profiles set referred_by = null where id::text like 'a000000%';
update public.profiles set referred_by = pg_temp.id(2) where id = pg_temp.id(5);
update public.profiles set referred_by = pg_temp.id(3) where id = pg_temp.id(6);
update public.profiles set created_at = now() - interval '2 days'
where id in (pg_temp.id(5), pg_temp.id(6));
select results_eq(
    $$select rank, place from public.giveaway_board(pg_temp.level(), 10)$$,
    $$values (1, 1), (1, 2)$$,
    'level, they share a rank and not a line');
create temp table level_wins (user_id uuid, wins int);
do $$ begin
    perform public.draw_giveaway(pg_temp.level());
    insert into level_wins select user_id, 1 from public.giveaway_winners
        where event_id = pg_temp.level() and prize = 'invites';
end $$;
select results_eq(
    $$select user_id from level_wins order by 1$$,
    $$values (pg_temp.id(2)), (pg_temp.id(3))$$,
    'two level win one each');
delete from public.giveaway_winners where event_id = pg_temp.level();
update public.profiles set referred_by = pg_temp.id(4),
    created_at = now() - interval '2 days' where id = pg_temp.id(8);
do $$ begin
    truncate level_wins;
    for i in 1..60 loop
        perform public.draw_giveaway(pg_temp.level());
        insert into level_wins
        select user_id, count(*) over () from public.giveaway_winners
            where event_id = pg_temp.level() and prize = 'invites';
        delete from public.giveaway_winners where event_id = pg_temp.level();
    end loop;
end $$;
select is((select max(wins) from level_wins), 2, 'three level, two win');
select is((select count(distinct user_id)::int from level_wins), 3,
    'and any of them can');

-- The weights: with 99 of 100 tickets, almost always them.
insert into public.events (slug, kind, name, starts_at, ends_at)
values ('test-weights', 'giveaway', 'Weights', now() - interval '3 days',
        now() - interval '1 minute');
insert into public.giveaways (event_id, draw_prize, invite_prize)
select id, 20, 10 from public.events where slug = 'test-weights';
insert into public.giveaway_exclusions (event_id, user_id, prize)
select e.id, p.id, 'draw' from public.events e, public.profiles p
where e.slug = 'test-weights'
  and p.id not in (pg_temp.id(2), pg_temp.id(3));
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select ('b' || lpad(n::text, 7, '0') || '-0000-4000-8000-000000000000')::uuid, 'w' || n || '@test.test', now() - interval '1 day',
       jsonb_build_object('username', 'weight_' || n)
from generate_series(1, 97) n;
update public.profiles
set referred_by = pg_temp.id(2), created_at = now() - interval '2 days'
where id::text like 'b0000%';
insert into public.giveaway_exclusions (event_id, user_id, prize)
select e.id, p.id, 'draw' from public.events e, public.profiles p
where e.slug = 'test-weights' and p.id::text like 'b0000%';
create temp table drawn (user_id uuid);
do $$
declare v_event bigint := (select id from public.events where slug = 'test-weights');
begin
    for i in 1..200 loop
        perform public.draw_giveaway(v_event);
        insert into drawn select user_id from public.giveaway_winners
            where event_id = v_event and prize = 'draw';
        delete from public.giveaway_winners where event_id = v_event;
    end loop;
end $$;
select cmp_ok(
    (select count(*)::int from drawn where user_id = pg_temp.id(2)),
    '>', 180, 'every ticket has the same chance');

select is(
    public.bump_giveaway_friends(pg_temp.id(2), pg_temp.ev(), 'ana', '{"tickets": 2}'),
    1, 'the first friend starts a row');
select is(
    public.bump_giveaway_friends(pg_temp.id(2), pg_temp.ev(), 'bo', '{"tickets": 3}'),
    2, 'the next counts up on it');
select is(
    (select data -> 'names' from public.notifications
     where user_id = pg_temp.id(2) and kind = 'giveaway_friends'),
    '["bo", "ana"]'::jsonb, 'naming the newest first');
update public.notifications set read_at = now()
where user_id = pg_temp.id(2) and kind = 'giveaway_friends';
select is(
    public.bump_giveaway_friends(pg_temp.id(2), pg_temp.ev(), 'cy', '{"tickets": 4}'),
    1, 'once read, the next friend starts another');

set local role authenticated;
select throws_ok(
    'select * from public.giveaway_winners', '42501', null,
    'nobody reads the winners from the browser');
select throws_ok(
    'select public.draw_giveaway(1)', '42501', null,
    'or draws from it');
reset role;

select * from finish();
rollback;
