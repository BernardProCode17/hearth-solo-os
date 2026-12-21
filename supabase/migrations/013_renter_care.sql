-- ============================================================
-- Hearth — Solo OS | 013_renter_care.sql
--
-- v1.3 Renter Care:
-- - maintenance_requests: landlord/rental repair requests with category,
--   priority, status, room, key dates, landlord contact, and cost estimate.
-- - lease_profiles: lease + key dates (start/end, notice days, deposit,
--   renter's insurance renewal, landlord contact). Multiple historical leases
--   are allowed; the active lease is derived from lease_end >= today.
-- - condition_logs: Move-In / Move-Out Deposit Protector — room-by-room
--   condition ratings, notes, and an optional dated photo stored in the
--   private `vault` bucket under the owner's folder (client-validated with the
--   existing strict 6-MIME / 20 MB rules + signed URLs).
-- RLS: every table is own-rows-only (select/insert/update/delete with
-- auth.uid() = user_id). Additive / IF NOT EXISTS only.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

create table if not exists public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  category text
    check (category is null or category in ('plumbing', 'electrical', 'hvac', 'appliance', 'pest', 'general', 'other')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'urgent')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved')),
  location_room text,
  description text,
  landlord_contact text,
  submitted_date date,
  scheduled_date date,
  resolved_date date,
  cost_estimate numeric check (cost_estimate is null or cost_estimate >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists maintenance_requests_user_status_idx
  on public.maintenance_requests (user_id, status, created_at desc);

drop trigger if exists maintenance_requests_set_updated_at on public.maintenance_requests;
create trigger maintenance_requests_set_updated_at
  before update on public.maintenance_requests
  for each row execute function public.set_updated_at();

alter table public.maintenance_requests enable row level security;

drop policy if exists "maintenance_requests_select_own" on public.maintenance_requests;
create policy "maintenance_requests_select_own" on public.maintenance_requests
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "maintenance_requests_insert_own" on public.maintenance_requests;
create policy "maintenance_requests_insert_own" on public.maintenance_requests
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "maintenance_requests_update_own" on public.maintenance_requests;
create policy "maintenance_requests_update_own" on public.maintenance_requests
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "maintenance_requests_delete_own" on public.maintenance_requests;
create policy "maintenance_requests_delete_own" on public.maintenance_requests
  for delete
  to authenticated
  using (auth.uid() = user_id);

create table if not exists public.lease_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  property_label text,
  landlord_name text,
  landlord_phone text,
  landlord_email text,
  lease_start date,
  lease_end date,
  notice_days_before integer not null default 60
    check (notice_days_before >= 0 and notice_days_before <= 365),
  deposit_amount numeric check (deposit_amount is null or deposit_amount >= 0),
  insurance_renewal_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lease_profiles_user_start_idx
  on public.lease_profiles (user_id, lease_start desc);

drop trigger if exists lease_profiles_set_updated_at on public.lease_profiles;
create trigger lease_profiles_set_updated_at
  before update on public.lease_profiles
  for each row execute function public.set_updated_at();

alter table public.lease_profiles enable row level security;

drop policy if exists "lease_profiles_select_own" on public.lease_profiles;
create policy "lease_profiles_select_own" on public.lease_profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "lease_profiles_insert_own" on public.lease_profiles;
create policy "lease_profiles_insert_own" on public.lease_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "lease_profiles_update_own" on public.lease_profiles;
create policy "lease_profiles_update_own" on public.lease_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "lease_profiles_delete_own" on public.lease_profiles;
create policy "lease_profiles_delete_own" on public.lease_profiles
  for delete
  to authenticated
  using (auth.uid() = user_id);

create table if not exists public.condition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  lease_id uuid references public.lease_profiles (id) on delete set null,
  log_type text not null default 'move_in'
    check (log_type in ('move_in', 'move_out')),
  room_name text not null check (char_length(trim(room_name)) > 0),
  condition_rating text not null default 'good'
    check (condition_rating in ('excellent', 'good', 'fair', 'damaged')),
  notes text,
  photo_path text,
  logged_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists condition_logs_user_type_idx
  on public.condition_logs (user_id, log_type, logged_date desc);

create index if not exists condition_logs_lease_idx
  on public.condition_logs (lease_id);

alter table public.condition_logs enable row level security;

drop policy if exists "condition_logs_select_own" on public.condition_logs;
create policy "condition_logs_select_own" on public.condition_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "condition_logs_insert_own" on public.condition_logs;
create policy "condition_logs_insert_own" on public.condition_logs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "condition_logs_update_own" on public.condition_logs;
create policy "condition_logs_update_own" on public.condition_logs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "condition_logs_delete_own" on public.condition_logs;
create policy "condition_logs_delete_own" on public.condition_logs
  for delete
  to authenticated
  using (auth.uid() = user_id);
