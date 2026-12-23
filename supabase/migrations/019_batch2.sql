-- ============================================================
-- Hearth — Solo OS | 019_batch2.sql
--
-- v1.7.0 — QA Batch 2:
-- - profiles.property_name text: optional property name saved in Profile and
--   used to prefill new Lease forms (address / unit / city already exist on
--   profiles).
-- - jobs.schedule_entries jsonb not null default '[]': multi-date / time job
--   schedule entries replacing the free-text schedule notes
--   ([{ id, date: YYYY-MM-DD, start_time: HH:MM|null, end_time: HH:MM|null, note }]).
--   Legacy jobs.schedule_notes stays untouched.
-- Additive / idempotent only. No RLS changes (own-row policies cover both
-- tables). Applied with `npx supabase db push --remote`.
-- ============================================================

alter table public.profiles
  add column if not exists property_name text;

alter table public.jobs
  add column if not exists schedule_entries jsonb not null default '[]'::jsonb;

comment on column public.profiles.property_name is
  'Optional property name (e.g. Maple Court Apartments) used to prefill the Lease form.';

comment on column public.jobs.schedule_entries is
  'Optional job schedule entries: [{ id, date: YYYY-MM-DD, start_time: HH:MM|null, end_time: HH:MM|null, note }].';
