-- Task counts and shelf filters, worked out in the database.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
    ('ba100000-0000-4000-8000-000000000001', 'cd1@test.test', '{"username":"cd_one"}'),
    ('ba200000-0000-4000-8000-000000000002', 'cd2@test.test', '{"username":"cd_two"}');

insert into xp_events (user_id, source, key, xp, data, created_at) values
    ('ba100000-0000-4000-8000-000000000001', 'play', 'cd:1', 5, '{}', '2033-05-02'),
    ('ba100000-0000-4000-8000-000000000001', 'play', 'cd:2', 5, '{}', '2033-05-03'),
    ('ba100000-0000-4000-8000-000000000001', 'play', 'cd:3', 0, '{"revoked": true}', '2033-05-03'),
    ('ba100000-0000-4000-8000-000000000001', 'rate', 'cd:4', 5, '{}', '2033-05-04'),
    ('ba100000-0000-4000-8000-000000000001', 'rate', 'cd:5', 5, '{}', '2033-05-09'),
    ('ba200000-0000-4000-8000-000000000002', 'play', 'cd:6', 5, '{}', '2033-05-03');

select is(
    count_xp_sources('ba100000-0000-4000-8000-000000000001', '2033-05-02', '2033-05-09'),
    '{"play": 2, "rate": 1}'::jsonb,
    'counts by source, from the start and up to the end, less what was taken back');
select is(
    count_xp_sources('ba100000-0000-4000-8000-000000000001', '2034-01-01', '2034-01-02'),
    '{}'::jsonb, 'nothing done is an empty count');

insert into games (slug, title) values
    ('cd-alpha', 'CD Alpha 100%'), ('cd-beta', 'CD Beta'), ('cd-gamma', 'CD Gamma');
-- Its own genres: a clean database has none.
insert into genres (slug, name) values ('cd-one', 'CD One'), ('cd-two', 'CD Two');
insert into game_genres (game_id, genre_slug)
select g.id, x.slug
from games g cross join (values ('cd-one'), ('cd-two')) x (slug)
where g.slug = 'cd-alpha';

-- Alpha is played on one console and wished for on another.
insert into game_logs (user_id, game_id, status, system_slug)
select 'ba100000-0000-4000-8000-000000000001', g.id, v.status, v.system
from (values ('cd-alpha', 'played', 'android'), ('cd-alpha', 'wishlist', 'atari-2600'),
             ('cd-beta', 'played', 'atari-2600'), ('cd-gamma', 'backlog', null)
     ) v (slug, status, system)
join games g on g.slug = v.slug;
insert into game_logs (user_id, game_id, status)
select 'ba200000-0000-4000-8000-000000000002', id, 'wishlist'
from games where slug = 'cd-beta';

create function pg_temp.shelf(
    p_status text default null, p_title text default null,
    p_systems text[] default null, p_genres text[] default null,
    p_common uuid default null
) returns text language sql as $$
    select string_agg(g.slug::text, ',' order by g.slug::text)
    from public.shelf_rollups('ba100000-0000-4000-8000-000000000001',
                              p_status, p_title, p_systems, p_genres, p_common) r
    join public.games g on g.id = r.game_id;
$$;

select is(pg_temp.shelf(), 'cd-alpha,cd-beta,cd-gamma', 'unfiltered, every game once');
select is(pg_temp.shelf('played'), 'cd-alpha,cd-beta', 'by shelf');
select is(pg_temp.shelf(p_title => '%bEt%'), 'cd-beta', 'by title, whatever the case');
select is(pg_temp.shelf(p_title => '%100\%%'), 'cd-alpha', 'an escaped % is only a %');
select is(pg_temp.shelf('played', p_systems => array['atari-2600']), 'cd-beta',
    'by console, counting only logs on that shelf');
select is(pg_temp.shelf(p_genres => array['cd-one', 'cd-two']), 'cd-alpha',
    'by genre, once though it has two of them');
select is(pg_temp.shelf(p_common => 'ba200000-0000-4000-8000-000000000002'), 'cd-beta',
    'by what someone else has logged, wishlist included');
select is(pg_temp.shelf('backlog', p_common => 'ba200000-0000-4000-8000-000000000002'),
    null, 'filters narrow together');

select ok(not has_function_privilege('authenticated',
        'public.count_xp_sources(uuid, timestamptz, timestamptz)', 'execute'),
    'the browser cannot count anyone''s');
select ok(not has_function_privilege('authenticated',
        'public.shelf_rollups(uuid, text, text, text[], text[], uuid)', 'execute'),
    'or read anyone''s shelf');

select * from finish();
rollback;
