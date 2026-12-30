-- The People page's matches: who may be put in front of someone, what they
-- are said to share, and which game's picture they stand on.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(16);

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
update profiles p set profile_visibility = 'everyone', friend_requests_from = 'everyone'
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

create function pg_temp.has(n text) returns boolean language sql as $$
    select exists (select 1 from public.people_like_you(pg_temp.u('me'), 50)
                   where id = pg_temp.u(n)) $$;

select ok(pg_temp.has('close'), 'finds an open profile that shares games');
select ok(not pg_temp.has('friends_only'), 'leaves out a friends-only profile');
select ok(not pg_temp.has('private'), 'leaves out a private profile');
select ok(not pg_temp.has('friend'), 'leaves out friends');
select ok(not pg_temp.has('asked') and not pg_temp.has('declined'),
    'leaves out anyone already asked, whatever they said');
select ok(not pg_temp.has('blocked_me'), 'leaves out whoever blocked them');
select ok(not pg_temp.has('i_blocked'), 'leaves out whoever they blocked');
select ok(not pg_temp.has('nobody'), 'leaves out whoever takes no requests');
select ok(not pg_temp.has('fof'),
    'leaves out whoever only takes requests from friends of friends');
select ok(not pg_temp.has('adult'), 'an adult game is no common ground');

select results_eq(
    $$ select shared, agreement from people_like_you(pg_temp.u('me'), 50)
       where id = pg_temp.u('close') $$,
    $$ values (3, 90) $$,
    'counts and compares the games they both know, never the adult one');
select ok(
    (select not pg_temp.g('adult') = any (game_ids)
     from people_like_you(pg_temp.u('me'), 50) where id = pg_temp.u('close')),
    'never names an adult game');
select is(
    (select art_game_id from people_like_you(pg_temp.u('me'), 50)
     where id = pg_temp.u('close')),
    pg_temp.g('teen'),
    'takes its picture from a game known to suit teenagers');
select is(
    (select count(agreement)::int from people_like_you(pg_temp.u('me'), 50)
     where id in (pg_temp.u('far'), pg_temp.u('few'))),
    0,
    'gives no match on two games, or to someone who rates nothing alike');

insert into friendships (user_a_id, user_b_id, requested_by, status)
values (least(pg_temp.u('mutual'), pg_temp.u('fof')),
        greatest(pg_temp.u('mutual'), pg_temp.u('fof')),
        pg_temp.u('fof'), 'accepted');
select ok(pg_temp.has('fof'), 'brings them in once there is a friend in common');

select ok(
    not has_function_privilege('authenticated', 'public.people_like_you(uuid, int)', 'execute')
    and not has_function_privilege('anon', 'public.people_like_you(uuid, int)', 'execute'),
    'only the API may ask');

select * from finish();
rollback;
