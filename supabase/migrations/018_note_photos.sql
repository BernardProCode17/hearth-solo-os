-- ============================================================
-- Hearth — Solo OS | 018_note_photos.sql
--
-- v1.6.1 (QA Batch 1 follow-up) — Note photo attachments:
-- - notes gains `photo_paths text[] not null default '{}'`: up to 6 private
--   `vault` Storage object paths per note, stored ONLY as
--   `<auth.uid()>/notes/<timestamp>-<file>` (owner-folder first segment).
-- - No new bucket or policy is needed: 004_vault_storage.sql +
--   006_vault_mime_allowlist.sql already restrict the private `vault` bucket to
--   the owner folder ((storage.foldername(name))[1] = auth.uid()::text) with
--   the strict 6-MIME / 20 MB allowlist, and existing own-row RLS on notes
--   covers the new column (select/insert/update/delete).
-- - Additive / idempotent only. Safe to re-run. Existing rows default to '{}'.
-- ============================================================

alter table public.notes
  add column if not exists photo_paths text[] not null default '{}';

comment on column public.notes.photo_paths is
  'Private vault Storage object paths (<uid>/notes/<timestamp>-<file>); empty array when no photos.';
