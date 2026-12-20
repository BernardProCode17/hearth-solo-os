-- ============================================================
-- Hearth — Solo OS | 006_vault_mime_allowlist.sql
--
-- Strict server-side MIME allowlist + explicit 20 MB cap for the private
-- `vault` Storage bucket. Matches VAULT_ALLOWED_MIME_TYPES in
-- src/lib/vaultRules.ts (PDF + JPEG/PNG/WebP/HEIC/HEIF images only; no
-- HTML/SVG/JS/executable, no text/Office/ZIP, no octet-stream fallback).
-- Idempotent upsert so the private flag, allowlist, and size cap are enforced
-- even if the bucket pre-existed without a size limit (004 inserts with
-- `on conflict (id) do nothing`). Additive bucket configuration only — no
-- table/column changes.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vault',
  'vault',
  false,
  20971520,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
