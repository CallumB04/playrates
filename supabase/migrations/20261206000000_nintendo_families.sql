-- Nintendo split into the lines people think of, so the library filter, the
-- marks under a cover and the stats say DS or 3DS rather than one "Nintendo".
-- The machines were always separate; only their family was shared.
--
-- Each machine moves to its line's family, and the game and log rows that
-- named the old family follow it. Logs with no machine stay on `nintendo`:
-- which line they meant is not something to guess. Nothing is removed, so an
-- older tab that still sends `nintendo` for a log keeps working.

set search_path = pg_catalog, public;

insert into public.platforms (slug, display_name, sort_order) values
    ('nintendo-3ds', 'Nintendo 3DS', 66),
    ('nintendo-ds',  'Nintendo DS',  67),
    ('wii',          'Wii',          68),
    ('game-boy',     'Game Boy',     69)
on conflict (slug) do nothing;

create temporary table nintendo_moves (system_slug text primary key, platform_slug text);
insert into nintendo_moves values
    ('nintendo-3ds',     'nintendo-3ds'),
    ('nintendo-ds',      'nintendo-ds'),
    ('nintendo-dsi',     'nintendo-ds'),
    ('wii',              'wii'),
    ('wii-u',            'wii'),
    ('game-boy',         'game-boy'),
    ('game-boy-color',   'game-boy'),
    ('game-boy-advance', 'game-boy');

update public.platform_systems s
set platform_slug = m.platform_slug
from nintendo_moves m
where s.slug = m.system_slug;

insert into public.game_platforms (game_id, platform_slug)
select distinct gs.game_id, m.platform_slug
from public.game_systems gs
join nintendo_moves m on m.system_slug = gs.system_slug
on conflict do nothing;

-- `nintendo` stays on a game only while it still lists GameCube, 64, SNES or NES.
delete from public.game_platforms gp
where gp.platform_slug = 'nintendo'
  and not exists (
      select 1
      from public.game_systems gs
      join public.platform_systems ps on ps.slug = gs.system_slug
      where gs.game_id = gp.game_id and ps.platform_slug = 'nintendo'
  );

update public.game_logs l
set platform_slug = m.platform_slug
from nintendo_moves m
where l.system_slug = m.system_slug
  and l.platform_slug is distinct from m.platform_slug;

drop table nintendo_moves;
