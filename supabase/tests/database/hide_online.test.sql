-- Hiding when you're online: no view or function says when someone who
-- hides it was last here. And the games shared_players names.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
    ('b8100000-0000-4000-8000-000000000001', 'ho1@test.test', '{}'),
    ('b8200000-0000-4000-8000-000000000002', 'ho2@test.test', '{}'),
    ('b8300000-0000-4000-8000-000000000003', 'ho3@test.test', '{}');
update profiles p set username = v.username, last_seen_at = now(),
                      hide_online = (v.username = 'ho_hides'),
                      online_to_friends = false, profile_visibility = 'everyone'
from (values ('b8100000-0000-4000-8000-000000000001'::uuid, 'ho_me'),
             ('b8200000-0000-4000-8000-000000000002', 'ho_hides'),
             ('b8300000-0000-4000-8000-000000000003', 'ho_shows')) v (id, username)
where p.id = v.id;

-- Six plain games: the first has no cover, the last is the best known.
insert into games (slug, title, cover_url, log_count)
select 'hideon-' || n, 'HO ' || n,
       case when n > 1 then 'https://images.test/' || n || '.jpg' end, 0
from generate_series(1, 6) n;
insert into games (slug, title, cover_url, has_sexual_content)
values ('hideon-adult', 'HO Adult', 'https://images.test/adult.jpg', true);

insert into game_logs (user_id, game_id, status, rating)
select p.id, g.id, 'played', 9
from profiles p cross join games g
where p.username::text like 'ho\_%' and g.slug like 'hideon-%';
update games set log_count = 1000 where slug = 'hideon-6';

insert into reviews (user_id, game_id, log_id, body, is_public)
select l.user_id, l.game_id, l.id, 'Good', true
from game_logs l join games g on g.id = l.game_id
where l.user_id::text like 'b8_00000-%' and g.slug = 'hideon-1';

select results_eq(
    $$select username, last_seen_at is null
      from shared_players('b8100000-0000-4000-8000-000000000001', 50)
      where username like 'ho_%' order by username$$,
    $$values ('ho_hides', true), ('ho_shows', false)$$,
    'shared_players keeps it');
select results_eq(
    $$select username, last_seen_at is null
      from taste_matches('b8100000-0000-4000-8000-000000000001', 50)
      where username like 'ho_%' order by username$$,
    $$values ('ho_hides', true), ('ho_shows', false)$$,
    'taste_matches keeps it');
select results_eq(
    $$select username, last_seen_at is null
      from game_fans((select id from games where slug = 'hideon-1'), 50)
      order by username$$,
    $$values ('ho_hides', true), ('ho_me', false), ('ho_shows', false)$$,
    'game_fans keeps it');
select results_eq(
    $$select author_username::text, author_last_seen_at is null
      from review_cards where author_username::text like 'ho_%'
      order by 1$$,
    $$values ('ho_hides', true), ('ho_me', false), ('ho_shows', false)$$,
    'review_cards keeps it');

-- One game only ho_shows shares with me.
delete from game_logs l using games g
where g.id = l.game_id and g.slug = 'hideon-2'
  and l.user_id = 'b8200000-0000-4000-8000-000000000002';

select is(
    (select cardinality(game_ids)
     from shared_players('b8100000-0000-4000-8000-000000000001', 50)
     where username = 'ho_shows'),
    5, 'names five games in common');
select is(
    (select shared from shared_players('b8100000-0000-4000-8000-000000000001', 50)
     where username = 'ho_shows'),
    6, 'counts them all, the adult one apart');
select is(
    (select array_agg(g.slug::text order by g.slug::text)
     from shared_players('b8100000-0000-4000-8000-000000000001', 50) s
     cross join unnest(s.game_ids) as x(id)
     join games g on g.id = x.id
     where s.username = 'ho_shows'),
    array['hideon-2', 'hideon-3', 'hideon-4', 'hideon-5', 'hideon-6'],
    'one without a cover gives way, and an adult one is never named');
select is(
    (select array_agg(g.slug::text order by x.n)
     from shared_players('b8100000-0000-4000-8000-000000000001', 50) s
     cross join unnest(s.game_ids) with ordinality as x(id, n)
     join games g on g.id = x.id
     where s.username = 'ho_shows' and x.n <= 2),
    array['hideon-2', 'hideon-6'],
    'the one fewest others share comes first, then the best known');

insert into friendships (user_a_id, user_b_id, requested_by, status)
select 'b8100000-0000-4000-8000-000000000001', id,
       'b8100000-0000-4000-8000-000000000001', 'accepted'
from profiles where username in ('ho_hides', 'ho_shows');
select results_eq(
    $$select distinct actor_username::text, actor_last_seen_at is null
      from friend_activity
      where viewer_id = 'b8100000-0000-4000-8000-000000000001' order by 1$$,
    $$values ('ho_hides', true), ('ho_shows', false)$$,
    'friend_activity keeps it');

select * from finish();
rollback;
