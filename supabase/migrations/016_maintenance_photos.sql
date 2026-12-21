-- ============================================================
-- Hearth — Solo OS | 016_maintenance_photos.sql
--
-- v1.5 UI 3 — Maintenance photo attachments:
-- - maintenance_requests gains `photo_paths text[] not null default '{}'`:
--   up to 6 private `vault` Storage object paths per request, stored ONLY as
--   `<auth.uid()>/maintenance/<timestamp>-<file>` (owner-folder first segment).
-- - No new bucket or policy is needed: `004_vault_storage.sql` + `006_vault_mime_allowlist.sql`
--   already restrict the private `vault` bucket to the owner folder
--   (`(storage.foldername(name))[1] = auth.uid()::text`) with the strict
--   6-MIME / 20 MB allowlist, and existing own-row RLS on maintenance_requests
--   covers the new column (select/insert/update/delete).
-- - Additive / idempotent only. Safe to re-run. Existing rows default to '{}'.
-- ============================================================

alter table public.maintenance_requests
  add column if not exists photo_paths text[] not null default '{}';

comment on column public.maintenance_requests.photo_paths is
  'Private vault Storage object paths (<uid>/maintenance/<timestamp>-<file>); empty array when no photos.';
