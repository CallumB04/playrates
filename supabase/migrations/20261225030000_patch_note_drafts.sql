-- Patch notes written before they're published. Kept apart from the thread
-- itself, so nothing that reads the community can ever show one early.

set search_path = pg_catalog, public;

create table public.patch_note_drafts (
    id bigint generated always as identity primary key,
    -- The note as the editor has it: title, intro, items, outro.
    note jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.patch_note_drafts enable row level security;
revoke all on public.patch_note_drafts from anon, authenticated;
