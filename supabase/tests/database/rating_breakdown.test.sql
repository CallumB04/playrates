-- A log's category scores are all five known categories, each a whole
-- 1 to 10, or nothing at all.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

select ok(public.valid_rating_breakdown(null), 'no breakdown is fine');
select ok(
    not public.valid_rating_breakdown('{"gameplay": 9, "story": 7}'),
    'refuses some categories left out');
select ok(
    public.valid_rating_breakdown('{"gameplay": 1, "story": 10, "art": 5, "soundtrack": 6, "characters": 8}'),
    'all five, at the ends of the scale');
select ok(
    not public.valid_rating_breakdown('{}'),
    'an empty breakdown is stored as none, not as {}');
select ok(
    not public.valid_rating_breakdown('{"gameplay": 1, "story": 10, "art": 5, "soundtrack": 6, "graphics": 8}'),
    'refuses a category it does not know');
select ok(
    not public.valid_rating_breakdown('{"gameplay": 11, "story": 10, "art": 5, "soundtrack": 6, "characters": 8}')
    and not public.valid_rating_breakdown('{"gameplay": 0, "story": 10, "art": 5, "soundtrack": 6, "characters": 8}'),
    'refuses a score off the scale');
select ok(
    not public.valid_rating_breakdown('{"gameplay": 7.5, "story": 10, "art": 5, "soundtrack": 6, "characters": 8}')
    and not public.valid_rating_breakdown('{"gameplay": "9", "story": 10, "art": 5, "soundtrack": 6, "characters": 8}'),
    'refuses a half score, or one that is not a number');
select ok(
    not has_function_privilege('authenticated',
        'public.valid_rating_breakdown(jsonb)', 'execute'),
    'a member cannot call it directly');

select * from finish();
rollback;
