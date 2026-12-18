-- ============================================================
-- Hearth — Solo OS | 006_vault_mime_allowlist.sql
--
-- Server-side MIME allowlist for the private `vault` Storage bucket.
-- Matches VAULT_ALLOWED_MIME_TYPES in src/lib/vaultRules.ts and keeps
-- the bucket private at its existing 20 MB file size limit (migration 004).
-- Additive bucket configuration only — no table/column changes.
-- ============================================================

update storage.buckets
set allowed_mime_types = array[
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'text/plain',
  'text/csv',
  'text/rtf',
  'application/rtf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream'
]
where id = 'vault';
