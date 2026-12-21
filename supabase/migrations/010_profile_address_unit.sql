-- ============================================================
-- Hearth — Solo OS | 010_profile_address_unit.sql
--
-- Structured Address form refinement: optional Unit / apartment field under
-- the (now required) Street address. Street continues to use
-- `profiles.address`; City uses `city_label`; Province uses `region_code`;
-- Postal code uses `postal_code`; Country uses `country_code`.
-- Additive only. Run manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

alter table public.profiles
  add column if not exists address_unit text;
