-- Tier lists: a list whose games sit in tiers, S to F, or in an unplaced
-- tray until they're put in one. A list's kind is now one of three; ranked
-- stays beside it, kept in step by the API, for tabs still on the old code.
-- A game's tier lives on its row in the list, null while it's unplaced.

set search_path = pg_catalog, public;

alter table public.game_lists
    add column if not exists kind text not null default 'list';

update public.game_lists set kind = 'ranked' where ranked and kind = 'list';

alter table public.game_lists
    add constraint game_lists_kind check (kind in ('list', 'ranked', 'tier'));

alter table public.game_list_items
    add column if not exists tier text;

alter table public.game_list_items
    add constraint game_list_items_tier
        check (tier is null or tier in ('s', 'a', 'b', 'c', 'd', 'f'));

-- The view was made from l.*, which keeps the columns it had then.
drop view public.game_list_cards;

create view public.game_list_cards
with (security_invoker = true)
as
select
    l.*,
    coalesce(items.game_count, 0)::int as game_count,
    coalesce(votes.vote_count, 0)::int as vote_count,
    coalesce(items.first_game_ids, '{}') as first_game_ids,
    p.username as owner_username,
    p.avatar_url as owner_avatar_url,
    p.accent as owner_accent,
    p.profile_visibility as owner_visibility
from public.game_lists l
join public.profiles p on p.id = l.user_id
left join lateral (
    select
        count(*) as game_count,
        (array_agg(i.game_id order by i.added_at, i.position))[1:4]
            as first_game_ids
    from public.game_list_items i
    where i.list_id = l.id
) items on true
left join lateral (
    select count(*) as vote_count
    from public.game_list_votes v
    where v.list_id = l.id
) votes on true;

revoke all on public.game_list_cards from anon, authenticated;

-- Reordering or removing from a tier list through the old call keeps each
-- game's tier, rather than dropping every game back to unplaced.
create or replace function public.set_game_list_items(
    p_list_id bigint,
    p_game_ids bigint[]
)
returns void
language sql
set search_path = pg_catalog, public
as $$
    with gone as (
        delete from public.game_list_items
        where list_id = p_list_id
        returning game_id, added_at, tier
    )
    insert into public.game_list_items
        (list_id, game_id, position, added_at, tier)
    select p_list_id, t.game_id, (t.ordinality - 1)::integer,
           coalesce(gone.added_at, now()), gone.tier
    from unnest(p_game_ids) with ordinality as t (game_id, ordinality)
    left join gone on gone.game_id = t.game_id;
$$;

revoke execute on function public.set_game_list_items(bigint, bigint[])
    from anon, authenticated, public;

-- A tier list's games, their order and their tiers, in one statement. The
-- two arrays pair up; a null tier is unplaced.
create or replace function public.set_game_list_tiers(
    p_list_id bigint,
    p_game_ids bigint[],
    p_tiers text[]
)
returns void
language sql
security definer
set search_path = pg_catalog, public
as $$
    with gone as (
        delete from public.game_list_items
        where list_id = p_list_id
        returning game_id, added_at
    )
    insert into public.game_list_items
        (list_id, game_id, position, added_at, tier)
    select p_list_id, t.game_id, (t.ordinality - 1)::integer,
           coalesce(gone.added_at, now()), t.tier
    from unnest(p_game_ids, p_tiers) with ordinality as t (game_id, tier, ordinality)
    left join gone on gone.game_id = t.game_id;
$$;

revoke execute on function public.set_game_list_tiers(bigint, bigint[], text[])
    from anon, authenticated, public;
