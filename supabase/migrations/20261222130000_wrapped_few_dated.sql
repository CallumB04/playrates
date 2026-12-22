-- One game dated in the year kept a member to dates alone, so somebody with
-- one start date and fifty-six undated games had no Wrapped. Dates now stand
-- alone only once there are enough of them for a Wrapped; short of that, the
-- undated games logged in the year count beside them. A member with that
-- many dated sees no change, and the answers keep their shape.

set search_path = pg_catalog, public;

-- The day a log counts on in a year that goes by when games were logged: its
-- own date where it has one in the year, else the day it was made.
create or replace function public.wrapped_logged_on(
    p_status text,
    p_start date,
    p_finish date,
    p_created timestamptz,
    p_year int
)
returns date
language sql
immutable
set search_path = pg_catalog, public
as $$
    select coalesce(
        public.wrapped_played_on(p_start, p_finish, p_year),
        case
            when p_status in ('played', 'playing')
                 and p_start is null and p_finish is null
                 and extract(year from p_created at time zone 'UTC')::int = p_year
            then (p_created at time zone 'UTC')::date
        end
    );
$$;

revoke execute on function public.wrapped_logged_on(text, date, date, timestamptz, int)
    from anon, authenticated, public;

-- Whether a member's year goes by when games were logged: when fewer they'd
-- be shown are dated in it than a Wrapped needs (WRAPPED_MIN_GAMES in shared).
create or replace function public.wrapped_by_logged(
    p_user uuid,
    p_year int,
    p_include_sexual boolean
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select count(distinct l.game_id) < 3
    from public.game_logs l
    join public.games g on g.id = l.game_id
    where l.user_id = p_user
      and (p_include_sexual or not g.has_sexual_content)
      and public.wrapped_played_on(l.start_date, l.finish_date, p_year) is not null;
$$;

revoke execute on function public.wrapped_by_logged(uuid, int, boolean)
    from anon, authenticated, public;
