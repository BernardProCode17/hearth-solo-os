-- ============================================================
-- Hearth — Solo OS | 002_seed_idempotency.sql
--
-- Database-level duplicate-seed safety for the onboarding starter seeder.
-- Additive indexes only — no table/column renames; 001 stays the source of
-- truth for columns and constraints.
-- ============================================================

-- Seeded tasks are unique per (user, title). Partial index so user-created
-- tasks may still share titles freely.
create unique index if not exists tasks_user_seeded_title_uidx
  on public.tasks (user_id, title)
  where is_seeded;

-- Consumables are one inventory row per (user, name). Keeps starter seeding
-- (and future restock flows) from creating duplicate supply rows.
create unique index if not exists consumables_user_name_uidx
  on public.consumables (user_id, name);
