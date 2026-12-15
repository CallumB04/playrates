-- Who to tell that a year's Wrapped is ready: members seen lately with
-- enough games in the year for a story. Counted as user_wrapped counts
-- them (a log in the year it was finished, else started, else made, adult
-- games only for a member who has chosen them), so nobody is sent to a
-- Wrapped too thin to open.

set search_path = pg_catalog, public;

create or replace function public.wrapped_ready_members(
    p_year int,
    p_since timestamptz,
    p_min_games int
)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select p.id
    from public.profiles p
    where p.last_seen_at >= p_since
      and (
          select count(distinct l.game_id)
          from public.game_logs l
          join public.games g on g.id = l.game_id
          where l.user_id = p.id
            and (p.show_sexual_content or not g.has_sexual_content)
            and extract(year from coalesce(
                    l.finish_date, l.start_date, (l.created_at at time zone 'UTC')::date
                ))::int = p_year
      ) >= p_min_games
    order by p.id;
$$;

revoke execute on function public.wrapped_ready_members(int, timestamptz, int)
    from anon, authenticated, public;
