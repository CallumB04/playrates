-- PlayRates is for 13 and over. Anyone who thinks a member is younger can
-- say so as a report reason of its own, so the admins can act on it.

set search_path = pg_catalog, public;

alter table public.content_reports drop constraint content_reports_reason;
alter table public.content_reports add constraint content_reports_reason check (
    reason in ('spam', 'harassment', 'hate', 'sexual', 'illegal', 'underage', 'other'));
