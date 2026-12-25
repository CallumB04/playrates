-- Feedback: what can be sent, and the score it adds up to.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);
delete from feedback;

insert into auth.users (id, email, raw_user_meta_data) values
    ('bc100000-0000-4000-8000-000000000001', 'fb1@test.test', '{"username":"fb_one"}'),
    ('bc200000-0000-4000-8000-000000000002', 'fb2@test.test', '{"username":"fb_two"}');

select is(feedback_summary() - 'trend',
          '{"average": null, "people": 0, "scores": [0, 0, 0, 0, 0]}'::jsonb, 'nothing yet');

insert into feedback (user_id, rating, kind, message, created_at) values
    ('bc100000-0000-4000-8000-000000000001', 1, null, null, now() - interval '30 days'),
    ('bc100000-0000-4000-8000-000000000001', 5, null, null, now() - interval '1 hour'),
    ('bc200000-0000-4000-8000-000000000002', 4, 'idea', 'More covers', now() - interval '1 hour'),
    ('bc200000-0000-4000-8000-000000000002', null, 'problem', 'It broke', now() - interval '1 minute');

select is(feedback_summary() - 'trend',
          '{"average": 4.50, "people": 2, "scores": [0, 0, 0, 1, 1]}'::jsonb,
          'one score each, the latest they gave');
select is((select (feedback_summary() -> 'trend' -> 0 ->> 'average')::numeric), 1.00,
          'the trend is what the average was then');
select is((select (feedback_summary() -> 'trend' -> -1 ->> 'average')::numeric), 4.50,
          'and ends where it is now');

select throws_ok($$ insert into feedback (user_id) values ('bc100000-0000-4000-8000-000000000001') $$,
                 '23514', null, 'an empty one is refused');
select throws_ok($$ insert into feedback (user_id, rating) values ('bc100000-0000-4000-8000-000000000001', 6) $$,
                 '23514', null, 'a score stops at 5');
select throws_ok($$ insert into feedback (user_id, message) values ('bc100000-0000-4000-8000-000000000001', 'hi') $$,
                 '23514', null, 'a message says what kind it is');

delete from auth.users where id = 'bc100000-0000-4000-8000-000000000001';
select is((select count(*)::int from feedback), 2, 'it goes with the account');
select ok(not has_table_privilege('authenticated', 'public.feedback', 'select')
          and not has_function_privilege('authenticated', 'public.feedback_summary(int)', 'execute'),
          'neither is open to the browser');

select * from finish();
rollback;
