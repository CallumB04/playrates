-- Replaced by raise_notifications_once_new in November, and nothing
-- deployed has called it since.

set search_path = pg_catalog, public;

drop function if exists public.raise_notifications_once(jsonb);
