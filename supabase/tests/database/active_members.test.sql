-- The members shown to somebody nobody matches yet: the same people may be
-- put in front of them as people_like_you allows, the busiest first.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

create temp table who (name text primary key, id uuid) on commit drop;
insert into who
select n, ('a81000' || lpad(i::text, 2, '0') || '-0000-4000-8000-000000000000')::uuid
from unnest(array['me', 'close', 'far', 'few', 'friends_only', 'private',
                  'friend', 'asked', 'declined', 'blocked_me', 'i_blocked',
                  'nobody', 'fof', 'adult', 'mutual'])
     with ordinality t(n, i);
insert into auth.users (id, email, raw_user_meta_data)
select id, name || '@ply.test', '{}'::jsonb
from who;
update profiles p set profile_visibility = 'everyone', friend_requests_from = 'everyone',
    onboarded_at = now()
from who w where w.id = p.id;
update profiles set profile_visibility = 'friends' where id = (select id from who where name = 'friends_only');
update profiles set profile_visibility = 'private' where id = (select id from who where name = 'private');
update profiles set friend_requests_from = 'nobody' where id = (select id from who where name = 'nobody');
update profiles set friend_requests_from = 'friends_of_friends' where id = (select id from who where name = 'fof');

insert into games (slug, title, has_sexual_content, esrb_rating, cover_url, banner_url, log_count) values
    ('ply-gory', 'PLY Gory', false, 'Mature', 'https://x.test/1.jpg', 'https://x.test/b1.jpg', 90),
    ('ply-teen', 'PLY Teen', false, 'Teen', 'https://x.test/2.jpg', 'https://x.test/b2.jpg', 10),
    ('ply-unrated', 'PLY Unrated', false, null, 'https://x.test/3.jpg', 'https://x.test/b3.jpg', 80),
    ('ply-adult', 'PLY Adult', true, 'Teen', 'https://x.test/4.jpg', 'https://x.test/b4.jpg', 99);

create function pg_temp.g(s text) returns bigint language sql as
    $$ select id from public.games where slug = 'ply-' || s $$;
create function pg_temp.u(s text) returns uuid language sql as
    $$ select id from who where name = s $$;

-- Me: all four, rated. Everyone else rates the three plain ones as I do,
-- but for: far (miles off), few (two of them), adult (only the adult one).
insert into game_logs (user_id, game_id, status, rating)
select pg_temp.u('me'), pg_temp.g(s), 'played', 9
from unnest(array['gory', 'teen', 'unrated', 'adult']) s;
insert into game_logs (user_id, game_id, status, rating)
select w.id, pg_temp.g(s), 'played', case when w.name = 'far' then 2 else 8 end
from who w cross join unnest(array['gory', 'teen', 'unrated']) s
where w.name not in ('me', 'adult', 'mutual')
  and not (w.name = 'few' and s = 'unrated');
insert into game_logs (user_id, game_id, status, rating) values
    (pg_temp.u('adult'), pg_temp.g('adult'), 'played', 9),
    (pg_temp.u('close'), pg_temp.g('adult'), 'played', 1);

insert into friendships (user_a_id, user_b_id, requested_by, status)
select least(pg_temp.u('me'), pg_temp.u(n)), greatest(pg_temp.u('me'), pg_temp.u(n)),
       pg_temp.u('me'), s
from (values ('friend', 'accepted'), ('asked', 'pending'),
             ('declined', 'declined'), ('mutual', 'accepted')) v(n, s);
insert into blocks (blocker_id, blocked_id) values
    (pg_temp.u('blocked_me'), pg_temp.u('me')),
    (pg_temp.u('me'), pg_temp.u('i_blocked'));

-- Logging the games earned them some already.
delete from xp_events e using who w where w.id = e.user_id;
insert into xp_events (user_id, source, key, xp, created_at)
select id, (select min(source) from xp_rules), 'ply:' || name,
       case name when 'close' then 100000 when 'far' then 90000 else 50000 end,
       case when name = 'far' then now() - interval '40 days' else now() end
from who;

create function pg_temp.has(n text) returns boolean language sql as $$
    select exists (select 1 from public.active_members(pg_temp.u('me'), 500)
                   where id = pg_temp.u(n)) $$;

select is((select id from active_members(pg_temp.u('me'), 1)), pg_temp.u('close'),
    'puts whoever has done the most this month first');
select ok(
    (with shown as (select id, row_number() over () as n from active_members(pg_temp.u('me'), 500))
     select (select n from shown where id = pg_temp.u('far')) > (select n from shown where id = pg_temp.u('few'))),
    'puts anyone who has done nothing this month after those who have');
select ok(not pg_temp.has('me'), 'leaves out the member themselves');
select ok(not pg_temp.has('friends_only') and not pg_temp.has('private'),
    'leaves out profiles that are not open to everyone');
select ok(not pg_temp.has('friend') and not pg_temp.has('asked') and not pg_temp.has('declined'),
    'leaves out friends and anyone already asked');
select ok(not pg_temp.has('blocked_me'), 'leaves out whoever blocked them');
select ok(not pg_temp.has('i_blocked'), 'leaves out whoever they blocked');
select ok(not pg_temp.has('nobody'), 'leaves out whoever takes no requests');
select ok(not pg_temp.has('fof'),
    'leaves out whoever only takes requests from friends of friends');
select ok(
    (select not pg_temp.g('adult') = any (game_ids) from active_members(pg_temp.u('me'), 500)
     where id = pg_temp.u('close')),
    'never names an adult game');
update profiles set hide_online = true, last_seen_at = now() where id = pg_temp.u('close');
select is((select last_seen_at from active_members(pg_temp.u('me'), 1)), null,
    'says nothing of when somebody was here, if they hide it');
select ok(
    not has_function_privilege('authenticated', 'public.active_members(uuid, int)', 'execute')
    and not has_function_privilege('anon', 'public.active_members(uuid, int)', 'execute'),
    'only the API may ask');

select * from finish();
rollback;
