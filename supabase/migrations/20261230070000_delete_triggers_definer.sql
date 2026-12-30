-- Closing an account has to survive the cascade, whoever is running it.
--
-- GoTrue deletes the auth.users row as supabase_auth_admin, which holds no
-- privileges on our tables, and the triggers the cascade fires run as it
-- unless they are security definer. Since wishlist_ranks_sync arrived, on
-- 27 October 2026, nobody with a game logged could close their account; the
-- other three would have stopped anyone with a review or a list next.
-- 20260116000000 fixed the same thing once. The test beside this one now
-- holds every trigger that runs on a delete to it. Bodies unchanged.

set search_path = pg_catalog, public;

alter function public.wishlist_ranks_sync() security definer;
alter function public.review_clear_notifications() security definer;
alter function public.game_list_clear_notifications() security definer;
alter function public.community_thread_clear_notifications() security definer;

-- Nobody calls a trigger function directly, and these now run as their owner.
revoke execute on function public.wishlist_ranks_sync()
    from anon, authenticated, public;
revoke execute on function public.review_clear_notifications()
    from anon, authenticated, public;
revoke execute on function public.game_list_clear_notifications()
    from anon, authenticated, public;
revoke execute on function public.community_thread_clear_notifications()
    from anon, authenticated, public;
