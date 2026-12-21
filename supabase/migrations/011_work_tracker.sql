-- ============================================================
-- Hearth — Solo OS | 011_work_tracker.sql
--
-- v1.2 Work & Income Tracker:
-- - jobs: one row per job (full-time, part-time, gig/side job) with pay
--   settings (type, rate, frequency, next payday) and editable tax /
--   deduction overrides (income tax %, deductions %, fixed deductions).
-- - work_shifts: logged days/hours worked per job (cascade with the job).
-- RLS: every row is scoped to auth.uid() = user_id (select/insert/update/
-- delete). work_shifts writes additionally require the referenced job to
-- belong to the same user.
-- Additive only — existing tables keep their shape.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  job_type text not null default 'part_time'
    check (job_type in ('full_time', 'part_time', 'gig', 'other')),
  location text,
  schedule_notes text,
  pay_type text not null default 'hourly'
    check (pay_type in ('hourly', 'salary', 'per_shift')),
  pay_rate numeric not null check (pay_rate >= 0),
  pay_frequency text not null default 'biweekly'
    check (pay_frequency in ('weekly', 'biweekly', 'semi_monthly', 'monthly')),
  next_payday date,
  deductions_pct numeric not null default 0
    check (deductions_pct >= 0 and deductions_pct <= 100),
  deductions_fixed numeric not null default 0
    check (deductions_fixed >= 0),
  income_tax_pct numeric not null default 0
    check (income_tax_pct >= 0 and income_tax_pct <= 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists jobs_user_active_idx
  on public.jobs (user_id, is_active, created_at desc);

drop trigger if exists jobs_set_updated_at on public.jobs;
create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

alter table public.jobs enable row level security;

drop policy if exists "jobs_select_own" on public.jobs;
create policy "jobs_select_own" on public.jobs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "jobs_insert_own" on public.jobs;
create policy "jobs_insert_own" on public.jobs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "jobs_update_own" on public.jobs;
create policy "jobs_update_own" on public.jobs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "jobs_delete_own" on public.jobs;
create policy "jobs_delete_own" on public.jobs
  for delete
  to authenticated
  using (auth.uid() = user_id);

create table if not exists public.work_shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  work_date date not null,
  hours_worked numeric not null check (hours_worked > 0 and hours_worked <= 24),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists work_shifts_user_date_idx
  on public.work_shifts (user_id, work_date desc, created_at desc);

create index if not exists work_shifts_job_date_idx
  on public.work_shifts (job_id, work_date desc);

alter table public.work_shifts enable row level security;

drop policy if exists "work_shifts_select_own" on public.work_shifts;
create policy "work_shifts_select_own" on public.work_shifts
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "work_shifts_insert_own" on public.work_shifts;
create policy "work_shifts_insert_own" on public.work_shifts
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and j.user_id = auth.uid()
    )
  );

drop policy if exists "work_shifts_update_own" on public.work_shifts;
create policy "work_shifts_update_own" on public.work_shifts
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and j.user_id = auth.uid()
    )
  );

drop policy if exists "work_shifts_delete_own" on public.work_shifts;
create policy "work_shifts_delete_own" on public.work_shifts
  for delete
  to authenticated
  using (auth.uid() = user_id);
