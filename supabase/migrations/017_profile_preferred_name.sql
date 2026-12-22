-- ============================================================
-- 017_profile_preferred_name.sql
-- v1.6.0 — greeting name kept separate from the full legal name used in
-- emails and PDF exports (Safety & ICE Card, maintenance email signature).
-- Additive / IF NOT EXISTS only — existing tables keep their shape.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

alter table public.profiles
  add column if not exists preferred_name text;

comment on column public.profiles.preferred_name is
  'Optional greeting name (Today, welcome copy). Never overwrites full_name.';
