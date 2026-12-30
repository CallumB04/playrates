-- A picture's tone is one of two, and keeping it isn't an edit to the game.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(5);

insert into public.games (slug, title, igdb_id, updated_at)
values ('art-tone', 'Art Tone', 990101, '2020-01-01');

update public.games set art_tone = 'light', art_tone_url = 'https://x.test/a.jpg'
where slug = 'art-tone';
select is(
    (select updated_at from public.games where slug = 'art-tone'),
    '2020-01-01'::timestamptz,
    'keeping a tone leaves updated_at alone');

update public.games set description = 'New words' where slug = 'art-tone';
select isnt(
    (select updated_at from public.games where slug = 'art-tone'),
    '2020-01-01'::timestamptz,
    'an edit still moves it');

-- The trigger was made again to say so, and keeps what it knew before.
set local playrates.quiet_update = 'on';
update public.games set updated_at = '2020-01-01' where slug = 'art-tone';
update public.games set description = 'Newer words' where slug = 'art-tone';
select is(
    (select updated_at from public.games where slug = 'art-tone'),
    '2020-01-01'::timestamptz,
    'a quiet update still leaves it');
set local playrates.quiet_update = 'off';

select throws_ok(
    $$update public.games set art_tone = 'blue' where slug = 'art-tone'$$,
    '23514', null, 'a tone is dark or light');

select ok(
    not has_table_privilege('authenticated', 'public.games', 'update'),
    'nobody but the API can write one');

select * from finish();
rollback;
