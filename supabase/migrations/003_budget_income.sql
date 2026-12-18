-- ============================================================
-- Hearth — Solo OS | 003_budget_income.sql
--
-- Adds monthly income (CAD) to home_profile for the Budget summary card.
-- Additive column only — no table/column renames; keeps the 11-table schema.
-- ============================================================

alter table public.home_profile
  add column if not exists monthly_income numeric(12,2) not null default 0
  check (monthly_income >= 0);
