-- Threads about a topic, and requests for a missing game.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data)
values ('f1000000-0000-4000-8000-000000000001', 'f1@test.test', '{}');

select ok(
    create_topic_thread('f1000000-0000-4000-8000-000000000001', 'retro',
        'Cleaning cartridges', '{"type":"doc","content":[]}'::jsonb) > 0,
    'a topic thread opens');

select results_eq(
    $$select subject_kind, topic, game_id is null,
             (select count(*)::int from community_messages m where m.thread_id = t.id and m.is_opening)
      from community_threads t where title = 'Cleaning cartridges'$$,
    $$values ('topic'::text, 'retro'::text, true, 1)$$,
    'it has a topic, no game and its opening message');

select is(
    (select topic from community_thread_cards where title = 'Cleaning cartridges'),
    'retro', 'the card carries the topic');

select ok(
    (select id from community_threads where title = 'Cleaning cartridges')
        in (select community_thread_search('cartridges')),
    'search finds it');

select throws_ok(
    $$select create_topic_thread('f1000000-0000-4000-8000-000000000001', 'politics',
        'Anything', '{"type":"doc","content":[]}'::jsonb)$$,
    '23514', null, 'a topic not on the list is refused');

select throws_ok(
    $$insert into community_threads (subject_kind, title, topic, game_id)
      values ('game', 'Both', 'general', (select id from games limit 1))$$,
    '23514', null, 'a game thread can''t also have a topic');

select ok(
    not has_function_privilege('authenticated',
        'public.create_topic_thread(uuid, text, text, jsonb)', 'execute'),
    'the browser can''t open threads directly');

insert into game_requests (user_id, title)
values ('f1000000-0000-4000-8000-000000000001', 'Skies of Arcadia');

select throws_ok(
    $$insert into game_requests (user_id, title)
      values ('f1000000-0000-4000-8000-000000000001', 'skies of arcadia')$$,
    '23505', null, 'one open request per person and game');

update game_requests set status = 'added', resolved_at = now()
where title = 'Skies of Arcadia';
select lives_ok(
    $$insert into game_requests (user_id, title)
      values ('f1000000-0000-4000-8000-000000000001', 'Skies of Arcadia')$$,
    'asking again once the first is closed is a new request');

select ok(
    not has_table_privilege('authenticated', 'public.game_requests', 'select'),
    'the browser can''t read requests');

delete from auth.users where id = 'f1000000-0000-4000-8000-000000000001';
select is(
    (select count(*)::int from game_requests
     where user_id = 'f1000000-0000-4000-8000-000000000001'),
    0, 'requests go with the account');

select * from finish();
rollback;
