-- ============================================================
-- 026_global_tax_i18n.sql
-- v1.11.0 — Global country/region tax presets + tax mode + language.
--
-- Additive, idempotent, no RLS change:
-- - profiles.tax_mode      text not null default 'exclusive'
--     ('exclusive' = tax added at checkout, 'inclusive' = shelf price
--      already includes tax). Auto-defaults from the chosen country in
--      the app; the existing `tax_inclusive` boolean is kept as a
--      derived mirror (written together) so legacy reads stay correct.
-- - profiles.language_code text not null default 'en'
--     Device/app language (en | fr | de ...). No CHECK constraint on
--     purpose so adding a language later needs no migration.
-- ============================================================

alter table public.profiles
  add column if not exists tax_mode text not null default 'exclusive',
  add column if not exists language_code text not null default 'en';

-- Backfill tax_mode from the existing boolean (existing inclusive users keep it).
update public.profiles
   set tax_mode = 'inclusive'
 where tax_mode = 'exclusive'
   and tax_inclusive = true;

alter table public.profiles drop constraint if exists profiles_tax_mode_check;
alter table public.profiles
  add constraint profiles_tax_mode_check check (tax_mode in ('exclusive', 'inclusive'));
