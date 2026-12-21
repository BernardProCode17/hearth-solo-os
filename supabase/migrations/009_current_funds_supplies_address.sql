-- ============================================================
-- Hearth — Solo OS | 009_current_funds_supplies_address.sql
--
-- v1.1.1 refinement:
-- - profiles.current_funds: user-editable on-hand money (Fund section);
--   automatically adjusted when expenses, bill payments, or bought
--   purchases are spent.
-- - profiles.postal_code: structured Address form (province/territory
--   drives the automatic Canadian tax preset).
-- - consumables.last_price: last-bought unit price written by the
--   Purchases → Supplies sync on Mark bought.
-- Additive only — existing tables keep their shape.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

alter table public.profiles
  add column if not exists current_funds numeric(12,2) not null default 0,
  add column if not exists postal_code text;

alter table public.consumables
  add column if not exists last_price numeric
    check (last_price is null or last_price >= 0);
