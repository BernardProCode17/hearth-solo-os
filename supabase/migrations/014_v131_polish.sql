-- ============================================================
-- Hearth — Solo OS | 014_v131_polish.sql
--
-- v1.3.1 polish:
-- - notebooks: user-created note notebooks (title + optional colour).
--   notes.notebook_id links a note to a notebook; deleting a notebook keeps
--   its notes as standalone single notes (ON DELETE SET NULL).
-- - profiles.has_transport / transport_types: "Do you own a vehicle or
--   transport?" onboarding answer (car | bike | scooter | transit | other);
--   gates the Vehicles row in More.
-- - vehicles: cars / bikes / scooters / motorcycles with insurance +
--   registration renewal dates, last/next service dates, plate or serial.
-- - consumables (the Supplies inventory table): optional fill-level tracking
--   (`track_fill_level` default false so non-liquid items never show level
--   warnings; `fill_level_pct` 0-100 or null).
-- RLS: notebooks + vehicles are own-rows-only (select/insert/update/delete
-- with auth.uid() = user_id). Additive / IF NOT EXISTS only.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

create table if not exists public.notebooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notebooks_user_updated_idx
  on public.notebooks (user_id, updated_at desc);

drop trigger if exists notebooks_set_updated_at on public.notebooks;
create trigger notebooks_set_updated_at
  before update on public.notebooks
  for each row execute function public.set_updated_at();

alter table public.notebooks enable row level security;

drop policy if exists "notebooks_select_own" on public.notebooks;
create policy "notebooks_select_own" on public.notebooks
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "notebooks_insert_own" on public.notebooks;
create policy "notebooks_insert_own" on public.notebooks
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "notebooks_update_own" on public.notebooks;
create policy "notebooks_update_own" on public.notebooks
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notebooks_delete_own" on public.notebooks;
create policy "notebooks_delete_own" on public.notebooks
  for delete
  to authenticated
  using (auth.uid() = user_id);

alter table public.notes
  add column if not exists notebook_id uuid references public.notebooks (id) on delete set null;

create index if not exists notes_notebook_idx
  on public.notes (user_id, notebook_id);

alter table public.profiles
  add column if not exists has_transport boolean not null default false,
  add column if not exists transport_types text[] not null default '{}';

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  vehicle_type text not null default 'car'
    check (vehicle_type in ('car', 'bike', 'scooter', 'motorcycle', 'other')),
  make_model text,
  plate_or_serial text,
  insurance_renewal_date date,
  registration_renewal_date date,
  last_service_date date,
  next_service_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vehicles_user_updated_idx
  on public.vehicles (user_id, updated_at desc);

drop trigger if exists vehicles_set_updated_at on public.vehicles;
create trigger vehicles_set_updated_at
  before update on public.vehicles
  for each row execute function public.set_updated_at();

alter table public.vehicles enable row level security;

drop policy if exists "vehicles_select_own" on public.vehicles;
create policy "vehicles_select_own" on public.vehicles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "vehicles_insert_own" on public.vehicles;
create policy "vehicles_insert_own" on public.vehicles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "vehicles_update_own" on public.vehicles;
create policy "vehicles_update_own" on public.vehicles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "vehicles_delete_own" on public.vehicles;
create policy "vehicles_delete_own" on public.vehicles
  for delete
  to authenticated
  using (auth.uid() = user_id);

alter table public.consumables
  add column if not exists track_fill_level boolean not null default false,
  add column if not exists fill_level_pct integer
    check (fill_level_pct is null or (fill_level_pct >= 0 and fill_level_pct <= 100));
